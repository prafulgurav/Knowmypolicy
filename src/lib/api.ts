import type {
  AnalysisResult,
  CustomerProfile,
  GroundingSource,
  SumAssuredEstimate,
  UploadedPolicy,
} from '@/types';

// The frontend talks to its own backend (see /server), which holds the
// Anthropic key and calls Claude with web search. In dev, Vite proxies /api to
// the backend; in production, serve the built SPA behind the same origin.
const BASE = import.meta.env.VITE_API_BASE ?? '';

export interface AnalyzeApiResponse {
  id?: number;
  estimate: SumAssuredEstimate;
  result?: AnalysisResult;
  sources?: GroundingSource[];
  error?: string;
}

export interface HistoryItem {
  id: number;
  createdAt: string;
  fullName: string;
  city: string;
  state: string;
  family: string;
  kind: 'recommendation' | 'review';
  hadUpload: boolean;
  policyName: string | null;
  estLakhs: number | null;
}

export interface FullAnalysis {
  id: number;
  createdAt: string;
  profile: CustomerProfile;
  estimate: SumAssuredEstimate;
  result: AnalysisResult;
  sources: GroundingSource[];
}

export async function getHealth(): Promise<{ ok: boolean; aiConfigured: boolean }> {
  try {
    const res = await fetch(`${BASE}/api/health`);
    if (!res.ok) return { ok: false, aiConfigured: false };
    return await res.json();
  } catch {
    return { ok: false, aiConfigured: false };
  }
}

export async function analyze(
  profile: CustomerProfile,
  policy: UploadedPolicy | null
): Promise<AnalyzeApiResponse> {
  const res = await fetch(`${BASE}/api/analyze`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ profile, policy }),
  });
  const data = (await res.json().catch(() => ({}))) as AnalyzeApiResponse;
  if (!res.ok && !data.error) {
    throw new Error(`Request failed (${res.status}).`);
  }
  return data;
}

export async function listAnalyses(): Promise<HistoryItem[]> {
  try {
    const res = await fetch(`${BASE}/api/analyses`);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.analyses ?? []) as HistoryItem[];
  } catch {
    return [];
  }
}

export async function getAnalysis(id: number): Promise<FullAnalysis | null> {
  const res = await fetch(`${BASE}/api/analyses/${id}`);
  if (!res.ok) return null;
  return (await res.json()) as FullAnalysis;
}
