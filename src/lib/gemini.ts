import { GoogleGenAI } from '@google/genai';
import type {
  AnalysisResult,
  CustomerProfile,
  GroundingSource,
  PolicyReviewResult,
  RecommendationResult,
  SumAssuredEstimate,
  UploadedPolicy,
} from '@/types';
import { FAMILY_OPTIONS } from '@/types';
import { ageFromDob } from './age';
import { tierLabel } from './pincode';
import { formatLakhs } from './sumAssured';

const API_KEY = process.env.GEMINI_API_KEY || '';
export const hasApiKey = Boolean(API_KEY);

// gemini-2.5-flash supports Google Search grounding and multimodal PDF input,
// and is fast + inexpensive — a good fit for this consumer tool.
const MODEL = 'gemini-2.5-flash';

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!client) client = new GoogleGenAI({ apiKey: API_KEY });
  return client;
}

const SYSTEM_INSTRUCTION = `You are a senior health-insurance advisor specialising in the INDIAN retail health-insurance market (IRDAI-regulated insurers). You help ordinary customers understand the right sum insured and choose the best mediclaim / family-floater policy.

Rules:
- Use Google Search to ground every factual claim (plan features, waiting periods, premiums, sub-limits) in current information from insurer brochures, policy wordings and reputable aggregators (PolicyBazaar, Ditto, insurer sites). Prefer 2025–2026 data.
- All amounts are in Indian Rupees. Use "lakh" and "crore" and the ₹ symbol. Premiums must be realistic annual premiums for the given family and city.
- Be specific and name real insurers and plan names sold in India today.
- Premiums vary a lot, so give a realistic RANGE and note it's indicative.
- Never invent numbers you cannot ground. If unsure, say the range is indicative and advise verifying the brochure.
- Return ONLY the requested JSON. No markdown, no commentary, no code fences.`;

function profileBlock(
  profile: CustomerProfile,
  estimate: SumAssuredEstimate
): string {
  const fam = FAMILY_OPTIONS.find((f) => f.value === profile.family);
  const age = ageFromDob(profile.dateOfBirth);
  return [
    `Customer: ${profile.fullName || 'N/A'}`,
    `Date of birth: ${profile.dateOfBirth || 'N/A'}${age != null ? ` (age ~${age})` : ''}`,
    `Location: ${profile.city}, ${profile.state} — PIN ${profile.pincode} (${tierLabel(profile.tier)} city)`,
    `Family to cover: ${fam?.label ?? profile.family} (${fam?.adults ?? 1} adult(s), ${fam?.children ?? 0} child(ren))`,
    `Our internal deterministic estimate of the right sum insured: ${formatLakhs(estimate.recommendedLakhs)} (range ${formatLakhs(estimate.minLakhs)}–${formatLakhs(estimate.maxLakhs)}). Treat this as a starting anchor; refine it using medical-inflation and city-cost reasoning.`,
  ].join('\n');
}

const RECOMMENDATION_SCHEMA = `Return JSON with EXACTLY this shape:
{
  "rightSumAssured": {
    "amount": "e.g. ₹20 lakh (or a range)",
    "reasoning": "2-4 sentences: why this amount, referencing city cost, family size, age and medical inflation in India"
  },
  "topPolicies": [
    {
      "insurer": "insurer name",
      "planName": "exact plan name",
      "suggestedSumInsuredLakhs": "recommended SI for THIS family, e.g. 20",
      "approxAnnualPremium": "realistic annual premium range for this family & city, e.g. ₹18,000 – ₹26,000",
      "keyStrengths": ["3-5 short bullets"],
      "whatsCovered": ["4-6 concrete covered items / benefits"],
      "whatsNotCovered": ["2-4 key exclusions, sub-limits or waiting periods"],
      "bestFor": "one line on who this suits",
      "whyRecommended": "one line on why it makes the top-5 for THIS customer"
    }
  ],
  "howToChoose": ["3-5 practical tips for this customer"],
  "disclaimer": "one line reminder to verify brochure & consult an advisor"
}
Give EXACTLY 5 policies in topPolicies, ranked best-first for this specific customer.`;

const REVIEW_SCHEMA = `Return JSON with EXACTLY this shape:
{
  "detectedPolicy": {
    "insurer": "from the document if identifiable",
    "planName": "from the document",
    "currentSumInsured": "e.g. ₹5 lakh",
    "premium": "if visible in the document",
    "membersCovered": "who is covered per the document"
  },
  "rightSumAssured": {
    "amount": "the sum insured this family SHOULD carry",
    "reasoning": "why",
    "verdict": "one of: adequate | underinsured | overinsured | unclear"
  },
  "goodAboutPolicy": ["3-6 genuinely good things about the uploaded policy"],
  "gapsVsMarket": [
    {
      "feature": "benefit missing or weaker vs market (e.g. no restore, room-rent cap, consumables not covered)",
      "availableInOtherPolicies": "which insurers/plans offer it better",
      "premiumImpact": "rough premium difference if known"
    }
  ],
  "alternatives": [
    {
      "insurer": "...", "planName": "...",
      "suggestedSumInsuredLakhs": "...",
      "approxAnnualPremium": "realistic range for this family",
      "keyStrengths": ["..."],
      "whatsCovered": ["..."],
      "whatsNotCovered": ["..."],
      "whyRecommended": "why it's a better/complementary alternative"
    }
  ],
  "disclaimer": "verify brochure & consult an advisor"
}
Give 3-4 alternatives. If the document is unreadable or is not a health policy, still fill detectedPolicy with best-effort/unknown and explain in reasoning.`;

/** Pull JSON out of a model response that may contain stray text/fences. */
function extractJson<T>(raw: string): T {
  let text = raw.trim();
  // Strip ```json ... ``` fences if present.
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) text = fence[1].trim();
  // Otherwise slice from first { to last }.
  if (!text.startsWith('{')) {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start !== -1 && end !== -1) text = text.slice(start, end + 1);
  }
  return JSON.parse(text) as T;
}

interface GenAiResponseLike {
  text?: string;
  candidates?: Array<{
    groundingMetadata?: {
      groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
    };
  }>;
}

function extractSources(response: GenAiResponseLike): GroundingSource[] {
  const chunks =
    response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];
  for (const c of chunks) {
    const uri = c.web?.uri;
    if (!uri || seen.has(uri)) continue;
    seen.add(uri);
    sources.push({ uri, title: c.web?.title || uri });
  }
  return sources;
}

export interface AnalyzeResponse {
  result: AnalysisResult;
  sources: GroundingSource[];
}

export async function analyze(
  profile: CustomerProfile,
  estimate: SumAssuredEstimate,
  policy: UploadedPolicy | null
): Promise<AnalyzeResponse> {
  if (!hasApiKey) {
    throw new Error(
      'No Gemini API key configured. Add GEMINI_API_KEY to .env.local to enable live analysis.'
    );
  }

  const ai = getClient();
  const reviewing = Boolean(policy);

  const instruction = reviewing
    ? `The customer UPLOADED their current health-insurance policy (attached). Read it, then analyse it for this customer.\n\n${profileBlock(profile, estimate)}\n\nTasks:\n1) Identify the policy and its current sum insured.\n2) State the RIGHT sum insured for this family and whether the current cover is adequate / under / over insured, and WHY.\n3) List what is genuinely GOOD about this policy.\n4) List GAPS: what's missing or weaker vs better policies in the market, naming the plans that do it better, with premium impact.\n5) Suggest 3-4 concrete ALTERNATIVE / complementary policies with details and premiums for this family.\n\n${REVIEW_SCHEMA}`
    : `The customer did NOT upload a policy. Recommend from scratch.\n\n${profileBlock(profile, estimate)}\n\nTasks:\n1) State the RIGHT sum insured for this family and WHY (city cost, family size, age, ~14% medical inflation in India).\n2) Recommend the TOP 5 health-insurance policies for THIS customer, best-first, with realistic premiums for this family & city, what's covered, what's NOT covered, and why each is among the best for them.\n\n${RECOMMENDATION_SCHEMA}`;

  const parts: Array<
    { text: string } | { inlineData: { data: string; mimeType: string } }
  > = [];
  if (policy) {
    parts.push({
      inlineData: { data: policy.base64Data, mimeType: policy.mimeType },
    });
  }
  parts.push({ text: instruction });

  const response = (await ai.models.generateContent({
    model: MODEL,
    contents: [{ role: 'user', parts }],
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      tools: [{ googleSearch: {} }],
      temperature: 0.3,
    },
  })) as GenAiResponseLike;

  const raw = response.text ?? '';
  if (!raw) throw new Error('The AI returned an empty response. Please try again.');

  const sources = extractSources(response);

  if (reviewing) {
    const parsed = extractJson<Omit<PolicyReviewResult, 'kind'>>(raw);
    return { result: { kind: 'review', ...parsed }, sources };
  }
  const parsed = extractJson<Omit<RecommendationResult, 'kind'>>(raw);
  return { result: { kind: 'recommendation', ...parsed }, sources };
}
