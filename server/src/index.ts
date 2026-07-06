import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import type { CustomerProfile, UploadedPolicy, CityTier } from './types.js';
import { FAMILY_LABELS } from './types.js';
import { estimateSumAssured } from './domain.js';
import { analyze, hasApiKey } from './claude.js';
import {
  getAnalysis,
  listAnalyses,
  saveAnalysis,
} from './db.js';

const app = express();
// Policy PDFs are sent as base64 JSON; allow a generous body size (~20 MB file).
app.use(express.json({ limit: '30mb' }));
app.use(cors());

const PORT = Number(process.env.PORT || 8787);
const TIERS: CityTier[] = ['metro', 'tier2', 'tier3'];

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

app.listen(PORT, () => {
  console.log(
    `KnowMyPolicy API listening on http://localhost:${PORT} (AI ${hasApiKey() ? 'configured' : 'NOT configured'})`
  );
});
