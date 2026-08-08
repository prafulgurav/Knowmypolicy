import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type {
  AnalysisResult,
  CustomerProfile,
  GroundingSource,
  SumAssuredEstimate,
} from './types.js';

const DB_PATH = resolve(process.env.DB_PATH || './data/knowmypolicy.db');
mkdirSync(dirname(DB_PATH), { recursive: true });

// Single shared connection reused across all data modules (analyses, insurers,
// plans, crawl jobs). Exported so other stores don't open a second handle.
export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS analyses (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at    TEXT NOT NULL,
    full_name     TEXT NOT NULL,
    dob           TEXT,
    pincode       TEXT,
    city          TEXT,
    state         TEXT,
    tier          TEXT,
    family        TEXT,
    kind          TEXT NOT NULL,          -- 'recommendation' | 'review'
    had_upload    INTEGER NOT NULL,       -- 0 | 1
    policy_name   TEXT,
    est_lakhs     INTEGER,
    profile_json  TEXT NOT NULL,
    estimate_json TEXT NOT NULL,
    result_json   TEXT NOT NULL,
    sources_json  TEXT NOT NULL
  );
`);

export interface SavedAnalysisInput {
  createdAt: string;
  profile: CustomerProfile;
  estimate: SumAssuredEstimate;
  result: AnalysisResult;
  sources: GroundingSource[];
  hadUpload: boolean;
  policyName: string | null;
}

const insertStmt = db.prepare(`
  INSERT INTO analyses (
    created_at, full_name, dob, pincode, city, state, tier, family,
    kind, had_upload, policy_name, est_lakhs,
    profile_json, estimate_json, result_json, sources_json
  ) VALUES (
    @created_at, @full_name, @dob, @pincode, @city, @state, @tier, @family,
    @kind, @had_upload, @policy_name, @est_lakhs,
    @profile_json, @estimate_json, @result_json, @sources_json
  )
`);

export function saveAnalysis(input: SavedAnalysisInput): number {
  const { profile, estimate, result, sources } = input;
  const info = insertStmt.run({
    created_at: input.createdAt,
    full_name: profile.fullName,
    dob: profile.dateOfBirth,
    pincode: profile.pincode,
    city: profile.city,
    state: profile.state,
    tier: profile.tier,
    family: profile.family,
    kind: result.kind,
    had_upload: input.hadUpload ? 1 : 0,
    policy_name: input.policyName,
    est_lakhs: estimate.recommendedLakhs,
    profile_json: JSON.stringify(profile),
    estimate_json: JSON.stringify(estimate),
    result_json: JSON.stringify(result),
    sources_json: JSON.stringify(sources),
  });
  return Number(info.lastInsertRowid);
}

export interface HistoryRow {
  id: number;
  createdAt: string;
  fullName: string;
  city: string;
  state: string;
  family: string;
  kind: string;
  hadUpload: boolean;
  policyName: string | null;
  estLakhs: number | null;
}

const listStmt = db.prepare(`
  SELECT id, created_at, full_name, city, state, family, kind, had_upload, policy_name, est_lakhs
  FROM analyses ORDER BY id DESC LIMIT ?
`);

export function listAnalyses(limit = 30): HistoryRow[] {
  const rows = listStmt.all(limit) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    createdAt: String(r.created_at),
    fullName: String(r.full_name),
    city: String(r.city ?? ''),
    state: String(r.state ?? ''),
    family: String(r.family ?? ''),
    kind: String(r.kind),
    hadUpload: Number(r.had_upload) === 1,
    policyName: (r.policy_name as string | null) ?? null,
    estLakhs: r.est_lakhs == null ? null : Number(r.est_lakhs),
  }));
}

const getStmt = db.prepare(`SELECT * FROM analyses WHERE id = ?`);

export interface FullAnalysis {
  id: number;
  createdAt: string;
  profile: CustomerProfile;
  estimate: SumAssuredEstimate;
  result: AnalysisResult;
  sources: GroundingSource[];
}

export function getAnalysis(id: number): FullAnalysis | null {
  const row = getStmt.get(id) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: Number(row.id),
    createdAt: String(row.created_at),
    profile: JSON.parse(String(row.profile_json)),
    estimate: JSON.parse(String(row.estimate_json)),
    result: JSON.parse(String(row.result_json)),
    sources: JSON.parse(String(row.sources_json)),
  };
}
