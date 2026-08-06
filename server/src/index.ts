import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cron from 'node-cron';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { existsSync } from 'node:fs';
import type { CustomerProfile, UploadedPolicy, CityTier, AnalysisResult } from './types.js';
import { FAMILY_LABELS } from './types.js';
import { estimateSumAssured } from './domain.js';
import {
  analyze,
  hasApiKey,
  translateResult,
  supportedLanguages,
} from './claude.js';
import { getAnalysis, listAnalyses, saveAnalysis } from './db.js';
import {
  seedInsurers,
  listInsurers,
  createInsurer,
  updateInsurer,
  deleteInsurer,
  listPlans,
  listCrawlJobs,
  getCrawlJob,
  catalogStats,
} from './catalog.js';
import type { InsurerType } from './insurersSeed.js';
import { runCrawl } from './crawler.js';
import { login, logout, requireAdmin } from './auth.js';

const app = express();
// Policy PDFs are sent as base64 JSON; allow a generous body size (~20 MB file).
app.use(express.json({ limit: '30mb' }));
app.use(cors());

const PORT = Number(process.env.PORT || 8787);
const TIERS: CityTier[] = ['metro', 'tier2', 'tier3'];
const INSURER_TYPES: InsurerType[] = ['health', 'life', 'general'];

// Seed IRDAI insurer directory on first boot.
seedInsurers();

function validateProfile(body: unknown): CustomerProfile | { error: string } {
  if (!body || typeof body !== 'object') return { error: 'Missing body.' };
  const b = body as Record<string, unknown>;
  const fullName = String(b.fullName ?? '').trim();
  const dateOfBirth = String(b.dateOfBirth ?? '').trim();
  const pincode = String(b.pincode ?? '').trim();
  const city = String(b.city ?? '').trim();
  const state = String(b.state ?? '').trim();
  const tier = String(b.tier ?? 'tier2') as CityTier;
  const family = String(b.family ?? '') as CustomerProfile['family'];
  const rawIncome = Number(b.monthlyIncome ?? 0);
  const monthlyIncome =
    Number.isFinite(rawIncome) && rawIncome > 0 ? Math.round(rawIncome) : undefined;

  if (fullName.length < 2) return { error: 'Full name is required.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth))
    return { error: 'A valid date of birth (yyyy-mm-dd) is required.' };
  if (!/^\d{6}$/.test(pincode)) return { error: 'A 6-digit PIN code is required.' };
  if (!city) return { error: 'City is required.' };
  if (!TIERS.includes(tier)) return { error: 'Invalid city tier.' };
  if (!(family in FAMILY_LABELS)) return { error: 'Invalid family selection.' };

  return { fullName, dateOfBirth, pincode, city, state, tier, family, monthlyIncome };
}

function validatePolicy(raw: unknown): UploadedPolicy | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  const base64Data = String(p.base64Data ?? '');
  const mimeType = String(p.mimeType ?? '');
  if (!base64Data || !mimeType) return null;
  return {
    fileName: String(p.fileName ?? 'policy'),
    mimeType,
    base64Data,
    sizeBytes: Number(p.sizeBytes ?? 0),
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, aiConfigured: hasApiKey() });
});

// Languages available for the vernacular translation feature.
app.get('/api/languages', (_req, res) => {
  res.json({ languages: supportedLanguages() });
});

// Public stats for the landing page (no auth).
app.get('/api/public/stats', (_req, res) => {
  const s = catalogStats();
  res.json({
    insurers: s.activeInsurers,
    plans: s.plans,
    analyses: s.analyses,
    lastCrawlAt: s.lastCrawl?.finishedAt ?? s.lastCrawl?.startedAt ?? null,
  });
});

// Instant deterministic estimate — no AI, no key needed.
app.post('/api/estimate', (req, res) => {
  const profile = validateProfile(req.body);
  if ('error' in profile) return res.status(400).json({ error: profile.error });
  res.json({ estimate: estimateSumAssured(profile) });
});

// Full analysis via Claude + web search; persisted to SQLite.
app.post('/api/analyze', async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const profile = validateProfile(body.profile);
  if ('error' in profile) return res.status(400).json({ error: profile.error });

  const policy = validatePolicy(body.policy);
  const estimate = estimateSumAssured(profile);

  if (!hasApiKey()) {
    return res.status(503).json({
      error:
        'Live analysis is not configured on the server. Add ANTHROPIC_API_KEY to server/.env.',
      estimate,
    });
  }

  try {
    const { result, sources } = await analyze(profile, estimate, policy);
    const id = saveAnalysis({
      createdAt: new Date().toISOString(),
      profile,
      estimate,
      result,
      sources,
      hadUpload: Boolean(policy),
      policyName: policy?.fileName ?? null,
    });
    res.json({ id, estimate, result, sources });
  } catch (e) {
    console.error('[analyze] failed:', e);
    res.status(500).json({
      error: e instanceof Error ? e.message : 'Analysis failed. Please try again.',
      estimate,
    });
  }
});

// Translate a finished report into an Indian language (vernacular option).
app.post('/api/translate', async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const lang = String(body.lang ?? '').trim();
  const result = body.result as AnalysisResult | undefined;
  if (!result || (result.kind !== 'recommendation' && result.kind !== 'review')) {
    return res.status(400).json({ error: 'A valid report is required.' });
  }
  if (!lang) return res.status(400).json({ error: 'A target language is required.' });
  if (!hasApiKey()) {
    return res.status(503).json({ error: 'Translation needs ANTHROPIC_API_KEY on the server.' });
  }
  try {
    const translated = await translateResult(result, lang);
    res.json({ result: translated });
  } catch (e) {
    res.status(500).json({
      error: e instanceof Error ? e.message : 'Translation failed.',
    });
  }
});

app.get('/api/analyses', (_req, res) => {
  res.json({ analyses: listAnalyses(30) });
});

app.get('/api/analyses/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Bad id.' });
  const analysis = getAnalysis(id);
  if (!analysis) return res.status(404).json({ error: 'Not found.' });
  res.json(analysis);
});

// ---- Admin API -------------------------------------------------------------

app.post('/api/admin/login', (req, res) => {
  const b = (req.body ?? {}) as Record<string, unknown>;
  const result = login(String(b.username ?? ''), String(b.password ?? ''));
  if (!result) return res.status(401).json({ error: 'Invalid username or password.' });
  res.json({ token: result.token, user: String(b.username) });
});

app.post('/api/admin/logout', requireAdmin, (req, res) => {
  const h = req.headers.authorization;
  if (h?.startsWith('Bearer ')) logout(h.slice(7).trim());
  res.json({ ok: true });
});

// Session check — the admin UI calls this to know if the stored token is valid.
app.get('/api/admin/me', requireAdmin, (req, res) => {
  res.json({ user: (req as express.Request & { adminUser?: string }).adminUser });
});

app.get('/api/admin/stats', requireAdmin, (_req, res) => {
  res.json({ stats: catalogStats(), aiConfigured: hasApiKey() });
});

app.get('/api/admin/insurers', requireAdmin, (_req, res) => {
  res.json({ insurers: listInsurers() });
});

app.post('/api/admin/insurers', requireAdmin, (req, res) => {
  const b = (req.body ?? {}) as Record<string, unknown>;
  const name = String(b.name ?? '').trim();
  const type = String(b.type ?? '') as InsurerType;
  const website = String(b.website ?? '').trim();
  if (name.length < 2) return res.status(400).json({ error: 'Name is required.' });
  if (!INSURER_TYPES.includes(type))
    return res.status(400).json({ error: 'Type must be health, life or general.' });
  if (!/^https?:\/\//i.test(website))
    return res.status(400).json({ error: 'A valid website URL is required.' });
  try {
    const insurer = createInsurer({ name, type, website, active: b.active !== false });
    res.json({ insurer });
  } catch (e) {
    res.status(400).json({
      error: e instanceof Error && /UNIQUE/.test(e.message)
        ? 'An insurer with that name already exists.'
        : 'Could not create insurer.',
    });
  }
});

app.put('/api/admin/insurers/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Bad id.' });
  const b = (req.body ?? {}) as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  if (typeof b.name === 'string') patch.name = b.name.trim();
  if (typeof b.website === 'string') patch.website = b.website.trim();
  if (typeof b.active === 'boolean') patch.active = b.active;
  if (typeof b.type === 'string' && INSURER_TYPES.includes(b.type as InsurerType))
    patch.type = b.type;
  const insurer = updateInsurer(id, patch);
  if (!insurer) return res.status(404).json({ error: 'Insurer not found.' });
  res.json({ insurer });
});

app.delete('/api/admin/insurers/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Bad id.' });
  const ok = deleteInsurer(id);
  if (!ok) return res.status(404).json({ error: 'Insurer not found.' });
  res.json({ ok: true });
});

app.get('/api/admin/plans', requireAdmin, (req, res) => {
  const insurerId = req.query.insurerId ? Number(req.query.insurerId) : undefined;
  res.json({ plans: listPlans({ insurerId, limit: 1000 }) });
});

// Trigger the monthly crawl on demand.
app.post('/api/admin/crawl/run', requireAdmin, async (_req, res) => {
  if (!hasApiKey()) {
    return res
      .status(503)
      .json({ error: 'Crawling needs ANTHROPIC_API_KEY configured on the server.' });
  }
  try {
    const jobId = await runCrawl('manual');
    res.json({ jobId });
  } catch (e) {
    res.status(409).json({ error: e instanceof Error ? e.message : 'Could not start crawl.' });
  }
});

app.get('/api/admin/crawl/jobs', requireAdmin, (_req, res) => {
  res.json({ jobs: listCrawlJobs(20) });
});

app.get('/api/admin/crawl/jobs/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const job = getCrawlJob(id);
  if (!job) return res.status(404).json({ error: 'Job not found.' });
  res.json({ job });
});

// ---- Static SPA (single-origin deploy, e.g. Cloud Run) ---------------------

const __dirname = dirname(fileURLToPath(import.meta.url));
// Compiled server lives at server/dist; the built SPA at repo-root/dist.
const SPA_DIR = resolve(process.env.SPA_DIR || resolve(__dirname, '../../dist'));
if (existsSync(SPA_DIR)) {
  app.use(express.static(SPA_DIR));
  // SPA fallback for non-API GET routes.
  app.get(/^(?!\/api\/).*/, (_req, res) => {
    res.sendFile(resolve(SPA_DIR, 'index.html'));
  });
  console.log(`Serving SPA from ${SPA_DIR}`);
}

// ---- Monthly crawl schedule ------------------------------------------------

const CRAWL_CRON = process.env.CRAWL_CRON || '0 3 1 * *'; // 03:00 on the 1st monthly
const SCHEDULE_ENABLED = process.env.CRAWL_SCHEDULE_ENABLED !== 'false';
if (SCHEDULE_ENABLED && cron.validate(CRAWL_CRON)) {
  cron.schedule(CRAWL_CRON, () => {
    if (!hasApiKey()) return;
    console.log('[cron] Starting scheduled monthly crawl.');
    runCrawl('scheduled').catch((e) => console.error('[cron] crawl error:', e));
  });
  console.log(`Monthly crawl scheduled: "${CRAWL_CRON}"`);
}

app.listen(PORT, () => {
  console.log(
    `KnowMyPolicy API listening on http://localhost:${PORT} (AI ${hasApiKey() ? 'configured' : 'NOT configured'})`
  );
});
