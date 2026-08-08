// Monthly crawl job: walk every active insurer, discover its retail plans via
// Gemini + Google Search, and store them. Progress is tracked in crawl_jobs so the
// Admin console can show live status, last run, sites crawled and plan counts.
import { discoverPlans, hasApiKey } from './gemini.js';
import {
  listInsurers,
  savePlans,
  startCrawlJob,
  updateCrawlJob,
  getRunningJob,
  type Insurer,
} from './catalog.js';

// Small delay between insurers to be polite and stay within rate limits.
const PER_INSURER_DELAY_MS = Number(process.env.CRAWL_DELAY_MS || 1500);
// Cap insurers per run (0 = all). Useful to bound cost.
const MAX_INSURERS = Number(process.env.CRAWL_MAX_INSURERS || 0);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function crawlOne(job: number, insurer: Insurer): Promise<number> {
  const { plans } = await discoverPlans({
    name: insurer.name,
    type: insurer.type,
    website: insurer.website,
  });
  if (plans.length === 0) {
    updateCrawlJob(job, { logLine: `· ${insurer.name}: no plans found` });
    return 0;
  }
  const saved = savePlans(insurer, plans);
  updateCrawlJob(job, { logLine: `✓ ${insurer.name}: ${saved} plans` });
  return saved;
}

/**
 * Run a full crawl. Returns the job id immediately-ish; the heavy work runs to
 * completion in the awaited promise. Callers can `void runCrawl(...)` to run it
 * in the background and poll job status via the store.
 */
export async function runCrawl(
  trigger: 'manual' | 'scheduled' = 'manual'
): Promise<number> {
  if (!hasApiKey()) {
    throw new Error(
      'Cannot crawl: GEMINI_API_KEY is not configured on the server.'
    );
  }
  const existing = getRunningJob();
  if (existing) {
    throw new Error(`A crawl job is already running (job #${existing.id}).`);
  }

  let insurers = listInsurers({ activeOnly: true });
  if (MAX_INSURERS > 0) insurers = insurers.slice(0, MAX_INSURERS);

  const job = startCrawlJob(trigger, insurers.length);
  updateCrawlJob(job, {
    logLine: `Started ${trigger} crawl of ${insurers.length} active insurers.`,
  });

  // Run the crawl in the background so the HTTP handler can return the job id.
  void (async () => {
    let crawled = 0;
    let plansFound = 0;
    try {
      for (const insurer of insurers) {
        try {
          plansFound += await crawlOne(job, insurer);
        } catch (e) {
          updateCrawlJob(job, {
            logLine: `✗ ${insurer.name}: ${e instanceof Error ? e.message : 'failed'}`,
          });
        }
        crawled += 1;
        updateCrawlJob(job, { insurersCrawled: crawled, plansFound });
        if (PER_INSURER_DELAY_MS > 0) await sleep(PER_INSURER_DELAY_MS);
      }
      updateCrawlJob(job, {
        status: 'success',
        insurersCrawled: crawled,
        plansFound,
        finished: true,
        logLine: `Done. ${crawled} insurers crawled, ${plansFound} plans stored.`,
      });
    } catch (e) {
      updateCrawlJob(job, {
        status: 'failed',
        insurersCrawled: crawled,
        plansFound,
        finished: true,
        logLine: `Crawl failed: ${e instanceof Error ? e.message : 'unknown error'}`,
      });
    }
  })();

  return job;
}
