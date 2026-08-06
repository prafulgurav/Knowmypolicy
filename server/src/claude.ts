import Anthropic from '@anthropic-ai/sdk';
import type {
  AnalysisResult,
  CustomerProfile,
  GroundingSource,
  PolicyReviewResult,
  RecommendationResult,
  SumAssuredEstimate,
  UploadedPolicy,
} from './types.js';
import { FAMILY_LABELS } from './types.js';
import { ageFromDob, formatLakhs, tierLabel } from './domain.js';

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-opus-4-8';
const MAX_WEB_SEARCHES = Number(process.env.MAX_WEB_SEARCHES || 8);
const MAX_TURNS = 6; // resume budget for the server-side web-search loop

export function hasApiKey(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!client) client = new Anthropic(); // reads ANTHROPIC_API_KEY
  return client;
}

const SYSTEM_INSTRUCTION = `You are a senior health-insurance advisor specialising in the INDIAN retail health-insurance market (IRDAI-regulated insurers). You help ordinary customers understand the right sum insured and choose the best mediclaim / family-floater policy.

Rules:
- Use the web_search tool to ground every factual claim (plan features, waiting periods, premiums, sub-limits) in current information from insurer brochures, policy wordings and reputable aggregators (PolicyBazaar, Ditto, insurer sites). Prefer 2025–2026 data.
- All amounts are in Indian Rupees. Use "lakh" and "crore" and the ₹ symbol. Premiums must be realistic annual premiums for the given family and city.
- Be specific and name real insurers and plan names sold in India today.
- Premiums vary a lot, so give a realistic RANGE and note it's indicative.
- Never invent numbers you cannot ground. If unsure, say the range is indicative and advise verifying the brochure.
- Return ONLY the requested JSON as your final message. No markdown, no commentary, no code fences.`;

function profileBlock(
  profile: CustomerProfile,
  estimate: SumAssuredEstimate
): string {
  const fam = FAMILY_LABELS[profile.family];
  const age = ageFromDob(profile.dateOfBirth);
  const income =
    profile.monthlyIncome && profile.monthlyIncome > 0
      ? `Gross monthly income: ₹${profile.monthlyIncome.toLocaleString('en-IN')} (≈₹${((profile.monthlyIncome * 12) / 100000).toFixed(1)} lakh/year)`
      : 'Gross monthly income: not provided';
  return [
    `Customer: ${profile.fullName || 'N/A'}`,
    `Date of birth: ${profile.dateOfBirth || 'N/A'}${age != null ? ` (age ~${age})` : ''}`,
    `Location: ${profile.city}, ${profile.state} — PIN ${profile.pincode} (${tierLabel(profile.tier)} city)`,
    `Family to cover: ${fam.label} (${fam.adults} adult(s), ${fam.children} child(ren))`,
    income,
    `Our internal deterministic estimate of the right sum insured: ${formatLakhs(estimate.recommendedLakhs)} (range ${formatLakhs(estimate.minLakhs)}–${formatLakhs(estimate.maxLakhs)}). Treat this as a starting anchor.`,
    '',
    'How to determine the RIGHT sum insured (do this explicitly):',
    `1. Search for the typical cost of a MAJOR hospitalisation in ${profile.city} (major surgery / ICU / first-line cardiac or cancer treatment) at good private hospitals — this is the medical anchor.`,
    '2. Size cover to absorb a bad year (complications / second event / months of treatment) plus ~14% medical inflation, scaled for family size and the primary member\'s age.',
    '3. Cross-check against income: health cover should be at least ~50% of annual income (and up to ~1× for higher earners), and the premium should stay affordable (~5–6% of income). Recommend the HIGHER of the medical need and the income-based need, and explain which one drove the number.',
  ].join('\n');
}

const RECOMMENDATION_SCHEMA = `Return JSON with EXACTLY this shape:
{
  "rightSumAssured": { "amount": "e.g. ₹20 lakh (or a range)", "reasoning": "2-4 sentences on why, referencing city cost, family size, age and ~14% medical inflation in India" },
  "topPolicies": [
    { "insurer": "insurer name", "planName": "exact plan name", "suggestedSumInsuredLakhs": "recommended SI for THIS family e.g. 20", "approxAnnualPremium": "realistic annual premium range for this family & city e.g. ₹18,000 – ₹26,000", "keyStrengths": ["3-5 short bullets"], "whatsCovered": ["4-6 concrete covered items"], "whatsNotCovered": ["2-4 key exclusions / sub-limits / waiting periods"], "bestFor": "one line on who this suits", "whyRecommended": "one line on why it makes the top-5 for THIS customer" }
  ],
  "howToChoose": ["3-5 practical tips for this customer"],
  "disclaimer": "one line reminder to verify brochure & consult an advisor"
}
Give EXACTLY 5 policies in topPolicies, ranked best-first for this specific customer.`;

const REVIEW_SCHEMA = `Return JSON with EXACTLY this shape:
{
  "detectedPolicy": { "insurer": "from the document if identifiable", "planName": "from the document", "currentSumInsured": "e.g. ₹5 lakh", "premium": "if visible", "membersCovered": "who is covered per the document" },
  "rightSumAssured": { "amount": "the sum insured this family SHOULD carry", "reasoning": "why", "verdict": "one of: adequate | underinsured | overinsured | unclear" },
  "goodAboutPolicy": ["3-6 genuinely good things about the uploaded policy"],
  "gapsVsMarket": [ { "feature": "benefit missing or weaker vs market", "availableInOtherPolicies": "which insurers/plans offer it better", "premiumImpact": "rough premium difference if known" } ],
  "alternatives": [ { "insurer": "...", "planName": "...", "suggestedSumInsuredLakhs": "...", "approxAnnualPremium": "realistic range for this family", "keyStrengths": ["..."], "whatsCovered": ["..."], "whatsNotCovered": ["..."], "whyRecommended": "why it's a better/complementary alternative" } ],
  "disclaimer": "verify brochure & consult an advisor"
}
Give 3-4 alternatives. If the document is unreadable or not a health policy, still fill detectedPolicy with best-effort/unknown and explain in reasoning.`;

function extractJson<T>(raw: string): T {
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) text = fence[1].trim();
  if (!text.startsWith('{')) {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start !== -1 && end !== -1) text = text.slice(start, end + 1);
  }
  return JSON.parse(text) as T;
}

type UserBlock =
  | { type: 'text'; text: string }
  | {
      type: 'document';
      source: { type: 'base64'; media_type: 'application/pdf'; data: string };
    }
  | {
      type: 'image';
      source: {
        type: 'base64';
        media_type: 'image/png' | 'image/jpeg' | 'image/webp';
        data: string;
      };
    };

function policyToBlock(policy: UploadedPolicy): UserBlock | null {
  if (policy.mimeType === 'application/pdf') {
    return {
      type: 'document',
      source: { type: 'base64', media_type: 'application/pdf', data: policy.base64Data },
    };
  }
  if (['image/png', 'image/jpeg', 'image/webp'].includes(policy.mimeType)) {
    return {
      type: 'image',
      source: {
        type: 'base64',
        media_type: policy.mimeType as 'image/png' | 'image/jpeg' | 'image/webp',
        data: policy.base64Data,
      },
    };
  }
  return null;
}

export interface AnalyzeResponse {
  result: AnalysisResult;
  sources: GroundingSource[];
}

/**
 * Run the Claude agent with the server-side web_search tool, handling the
 * pause_turn resume loop, and return the final text + grounding sources.
 */
async function runAgent(
  system: string,
  content: UserBlock[]
): Promise<{ text: string; sources: GroundingSource[] }> {
  const ai = getClient();
  const messages: Anthropic.MessageParam[] = [
    { role: 'user', content: content as unknown as Anthropic.ContentBlockParam[] },
  ];
  const sourcesMap = new Map<string, GroundingSource>();
  let finalText = '';

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const stream = ai.messages.stream({
      model: MODEL,
      max_tokens: 8000,
      system,
      thinking: { type: 'adaptive' },
      tools: [
        { type: 'web_search_20260209', name: 'web_search', max_uses: MAX_WEB_SEARCHES },
      ],
      messages,
    });
    const msg = await stream.finalMessage();

    let turnText = '';
    for (const block of msg.content as unknown as Array<Record<string, unknown>>) {
      if (block.type === 'text' && typeof block.text === 'string') {
        turnText += block.text;
      }
      // Collect grounding sources from web_search_tool_result blocks.
      if (block.type === 'web_search_tool_result' && Array.isArray(block.content)) {
        for (const r of block.content as Array<Record<string, unknown>>) {
          const uri = typeof r.url === 'string' ? r.url : undefined;
          if (uri && !sourcesMap.has(uri)) {
            sourcesMap.set(uri, {
              uri,
              title: typeof r.title === 'string' && r.title ? r.title : uri,
            });
          }
        }
      }
    }
    if (turnText.trim()) finalText = turnText;

    if (msg.stop_reason === 'pause_turn') {
      // Server-side search loop paused; resend to continue where it left off.
      messages.push({ role: 'assistant', content: msg.content });
      continue;
    }
    break;
  }

  return { text: finalText, sources: [...sourcesMap.values()] };
}

// ---------------------------------------------------------------------------
// Catalogue crawl: discover an insurer's retail plans with inclusions/exclusions
// from its website via live web search. Used by the monthly crawl job.
// ---------------------------------------------------------------------------

export interface DiscoveredPlan {
  planName: string;
  category?: string;
  sumOptions?: string;
  inclusions: string[];
  exclusions: string[];
  highlights: string[];
  sourceUrl?: string;
}

const CRAWL_SYSTEM = `You are a data-extraction agent building a catalogue of Indian retail insurance products for an IRDAI-regulated market comparison tool. You use web_search to read the insurer's own website and reputable brochures, and you return STRICT JSON only — no prose, no markdown, no code fences. Never invent plans or features; only include products you can actually find. Amounts are in Indian Rupees (use "lakh"/"crore").`;

export async function discoverPlans(insurer: {
  name: string;
  type: string;
  website: string;
}): Promise<{ plans: DiscoveredPlan[]; sources: GroundingSource[] }> {
  if (!hasApiKey()) throw new Error('No ANTHROPIC_API_KEY configured.');

  const productWord =
    insurer.type === 'life' ? 'life-insurance (term / ULIP / endowment / savings)' : 'health-insurance (mediclaim / family floater / top-up)';

  const instruction = `Insurer: ${insurer.name}
Website: ${insurer.website}
Product line: ${insurer.type}

Use web_search to find the CURRENT retail ${productWord} plans this insurer actively sells in India (2025–2026). Read the insurer's own site and brochures where possible.

For EACH plan (up to 8 of the most prominent retail plans), extract:
- planName: the exact marketed plan name
- category: short type label (e.g. "Family floater", "Term", "ULIP", "Super top-up", "Senior citizen")
- sumOptions: available sum insured / sum assured range (e.g. "5–100 lakh")
- inclusions: 4–7 concrete things covered / key benefits
- exclusions: 3–5 key exclusions, sub-limits or waiting periods
- highlights: 2–4 standout selling points
- sourceUrl: the best URL you used for this plan

Return STRICT JSON with EXACTLY this shape (no other keys):
{ "plans": [ { "planName": "...", "category": "...", "sumOptions": "...", "inclusions": ["..."], "exclusions": ["..."], "highlights": ["..."], "sourceUrl": "https://..." } ] }
If you cannot find real plans for this insurer, return { "plans": [] }.`;

  const { text, sources } = await runAgent(CRAWL_SYSTEM, [
    { type: 'text', text: instruction },
  ]);
  if (!text) return { plans: [], sources };
  try {
    const parsed = extractJson<{ plans: DiscoveredPlan[] }>(text);
    const plans = Array.isArray(parsed.plans) ? parsed.plans : [];
    return { plans, sources };
  } catch {
    return { plans: [], sources };
  }
}

// ---------------------------------------------------------------------------
// Vernacular translation: translate a finished report (JSON) into an Indian
// language, preserving the JSON shape so the same UI renders it.
// ---------------------------------------------------------------------------

const LANGUAGE_NAMES: Record<string, string> = {
  hi: 'Hindi (हिन्दी)',
  mr: 'Marathi (मराठी)',
  ta: 'Tamil (தமிழ்)',
  te: 'Telugu (తెలుగు)',
  bn: 'Bengali (বাংলা)',
  gu: 'Gujarati (ગુજરાતી)',
  kn: 'Kannada (ಕನ್ನಡ)',
  ml: 'Malayalam (മലയാളം)',
  pa: 'Punjabi (ਪੰਜਾਬੀ)',
  en: 'English',
};

export function supportedLanguages(): Array<{ code: string; name: string }> {
  return Object.entries(LANGUAGE_NAMES).map(([code, name]) => ({ code, name }));
}

export async function translateResult(
  result: AnalysisResult,
  lang: string
): Promise<AnalysisResult> {
  if (lang === 'en' || !LANGUAGE_NAMES[lang]) return result;
  if (!hasApiKey()) throw new Error('No ANTHROPIC_API_KEY configured.');

  const ai = getClient();
  const system = `You are a professional translator for Indian insurance content. Translate all human-readable STRING VALUES of the given JSON into ${LANGUAGE_NAMES[lang]}. Rules:
- Keep the JSON structure, all keys, arrays and the "kind"/"verdict" enum values EXACTLY as-is (do not translate keys or enum tokens like "recommendation", "review", "adequate", "underinsured", "overinsured", "unclear").
- Keep insurer names, plan names, numbers, ₹ amounts, "lakh"/"crore" and URLs unchanged.
- Return ONLY the translated JSON. No markdown, no commentary, no code fences.`;

  const msg = await ai.messages.create({
    model: MODEL,
    max_tokens: 8000,
    system,
    messages: [{ role: 'user', content: JSON.stringify(result) }],
  });
  const text = msg.content
    .map((b) => (b.type === 'text' ? b.text : ''))
    .join('')
    .trim();
  if (!text) return result;
  try {
    const parsed = extractJson<AnalysisResult>(text);
    // Guard: preserve the discriminant if the model dropped/changed it.
    return { ...parsed, kind: result.kind } as AnalysisResult;
  } catch {
    return result;
  }
}

export async function analyze(
  profile: CustomerProfile,
  estimate: SumAssuredEstimate,
  policy: UploadedPolicy | null
): Promise<AnalyzeResponse> {
  if (!hasApiKey()) {
    throw new Error(
      'No ANTHROPIC_API_KEY configured on the server. Add it to server/.env to enable live analysis.'
    );
  }

  const reviewing = Boolean(policy);
  const content: UserBlock[] = [];

  if (policy) {
    const block = policyToBlock(policy);
    if (block) content.push(block);
  }

  const instruction = reviewing
    ? `The customer UPLOADED their current health-insurance policy (attached). Read it, then analyse it for this customer.\n\n${profileBlock(profile, estimate)}\n\nTasks:\n1) Identify the policy and its current sum insured.\n2) State the RIGHT sum insured for this family and whether the current cover is adequate / under / over insured, and WHY.\n3) List what is genuinely GOOD about this policy.\n4) List GAPS: what's missing or weaker vs better policies in the market, naming the plans that do it better, with premium impact.\n5) Suggest 3-4 concrete ALTERNATIVE / complementary policies with details and premiums for this family.\n\n${REVIEW_SCHEMA}`
    : `The customer did NOT upload a policy. Recommend from scratch.\n\n${profileBlock(profile, estimate)}\n\nTasks:\n1) State the RIGHT sum insured for this family and WHY (city cost, family size, age, ~14% medical inflation in India).\n2) Recommend the TOP 5 health-insurance policies for THIS customer, best-first, with realistic premiums for this family & city, what's covered, what's NOT covered, and why each is among the best for them.\n\n${RECOMMENDATION_SCHEMA}`;

  content.push({ type: 'text', text: instruction });

  const { text, sources } = await runAgent(SYSTEM_INSTRUCTION, content);
  if (!text) throw new Error('The AI returned an empty response. Please try again.');

  if (reviewing) {
    const parsed = extractJson<Omit<PolicyReviewResult, 'kind'>>(text);
    return { result: { kind: 'review', ...parsed }, sources };
  }
  const parsed = extractJson<Omit<RecommendationResult, 'kind'>>(text);
  return { result: { kind: 'recommendation', ...parsed }, sources };
}
