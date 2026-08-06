import type {
  AnalysisResult,
  CustomerProfile,
  GroundingSource,
  SumAssuredEstimate,
  UploadedPolicy,
} from '@/types';

// The frontend talks to its own backend (see /server), which holds the
// Gemini key and calls Gemini with Google Search. In dev, Vite proxies /api to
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

// ---- Public stats & vernacular ---------------------------------------------

export interface PublicStats {
  insurers: number;
  plans: number;
  analyses: number;
  lastCrawlAt: string | null;
}

export async function getPublicStats(): Promise<PublicStats> {
  try {
    const res = await fetch(`${BASE}/api/public/stats`);
    if (!res.ok) throw new Error('bad');
    return (await res.json()) as PublicStats;
  } catch {
    return { insurers: 0, plans: 0, analyses: 0, lastCrawlAt: null };
  }
}

export async function translateReport(
  result: AnalysisResult,
  lang: string
): Promise<AnalysisResult> {
  if (lang === 'en') return result;
  const res = await fetch(`${BASE}/api/translate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ result, lang }),
  });
  if (!res.ok) throw new Error('Translation failed.');
  const data = (await res.json()) as { result: AnalysisResult };
  return data.result;
}

// ---- Admin API -------------------------------------------------------------

export type InsurerType = 'health' | 'life' | 'general';

export interface Insurer {
  id: number;
  name: string;
  type: InsurerType;
  website: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  planCount?: number;
}

export interface CrawlJob {
  id: number;
  startedAt: string;
  finishedAt: string | null;
  status: 'running' | 'success' | 'failed' | 'cancelled';
  trigger: 'manual' | 'scheduled';
  insurersTotal: number;
  insurersCrawled: number;
  plansFound: number;
  log: string[];
}

export interface AdminStats {
  insurers: number;
  activeInsurers: number;
  health: number;
  life: number;
  general: number;
  plans: number;
  analyses: number;
  lastCrawl: CrawlJob | null;
}

const TOKEN_KEY = 'kmp_admin_token';
export const adminToken = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

async function adminFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = adminToken.get();
  const headers = new Headers(init.headers);
  if (token) headers.set('authorization', `Bearer ${token}`);
  if (init.body) headers.set('content-type', 'application/json');
  return fetch(`${BASE}${path}`, { ...init, headers });
}

export async function adminLogin(
  username: string,
  password: string
): Promise<{ token: string } | { error: string }> {
  const res = await fetch(`${BASE}/api/admin/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
  if (!res.ok || !data.token) return { error: data.error ?? 'Login failed.' };
  adminToken.set(data.token);
  return { token: data.token };
}

export async function adminCheck(): Promise<boolean> {
  if (!adminToken.get()) return false;
  const res = await adminFetch('/api/admin/me');
  return res.ok;
}

export async function adminLogout(): Promise<void> {
  await adminFetch('/api/admin/logout', { method: 'POST' }).catch(() => {});
  adminToken.clear();
}

export async function adminGetStats(): Promise<{ stats: AdminStats; aiConfigured: boolean }> {
  const res = await adminFetch('/api/admin/stats');
  if (!res.ok) throw new Error('Unauthorised');
  return (await res.json()) as { stats: AdminStats; aiConfigured: boolean };
}

export async function adminListInsurers(): Promise<Insurer[]> {
  const res = await adminFetch('/api/admin/insurers');
  if (!res.ok) throw new Error('Unauthorised');
  return ((await res.json()) as { insurers: Insurer[] }).insurers;
}

export async function adminCreateInsurer(input: {
  name: string;
  type: InsurerType;
  website: string;
}): Promise<Insurer> {
  const res = await adminFetch('/api/admin/insurers', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  const data = (await res.json().catch(() => ({}))) as { insurer?: Insurer; error?: string };
  if (!res.ok || !data.insurer) throw new Error(data.error ?? 'Could not add insurer.');
  return data.insurer;
}

export async function adminUpdateInsurer(
  id: number,
  patch: Partial<{ name: string; type: InsurerType; website: string; active: boolean }>
): Promise<Insurer> {
  const res = await adminFetch(`/api/admin/insurers/${id}`, {
    method: 'PUT',
    body: JSON.stringify(patch),
  });
  const data = (await res.json().catch(() => ({}))) as { insurer?: Insurer; error?: string };
  if (!res.ok || !data.insurer) throw new Error(data.error ?? 'Could not update insurer.');
  return data.insurer;
}

export async function adminDeleteInsurer(id: number): Promise<void> {
  const res = await adminFetch(`/api/admin/insurers/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Could not delete insurer.');
}

export async function adminRunCrawl(): Promise<{ jobId: number } | { error: string }> {
  const res = await adminFetch('/api/admin/crawl/run', { method: 'POST' });
  const data = (await res.json().catch(() => ({}))) as { jobId?: number; error?: string };
  if (!res.ok || data.jobId == null) return { error: data.error ?? 'Could not start crawl.' };
  return { jobId: data.jobId };
}

export async function adminListJobs(): Promise<CrawlJob[]> {
  const res = await adminFetch('/api/admin/crawl/jobs');
  if (!res.ok) throw new Error('Unauthorised');
  return ((await res.json()) as { jobs: CrawlJob[] }).jobs;
}
