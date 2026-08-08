// Catalog store: IRDAI insurers, their crawled plans, and monthly crawl jobs.
// Shares the single SQLite connection opened in db.ts.
import { db } from './db.js';
import { SEED_INSURERS, type InsurerType } from './insurersSeed.js';

db.exec(`
  CREATE TABLE IF NOT EXISTS insurers (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    type        TEXT NOT NULL,              -- 'health' | 'life' | 'general'
    website     TEXT NOT NULL,
    active      INTEGER NOT NULL DEFAULT 1, -- 0 | 1
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL,
    UNIQUE(name)
  );

  CREATE TABLE IF NOT EXISTS plans (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    insurer_id    INTEGER NOT NULL,
    insurer_name  TEXT NOT NULL,
    plan_name     TEXT NOT NULL,
    category      TEXT,                     -- health / term / ULIP / endowment ...
    sum_options   TEXT,                     -- e.g. "5–100 lakh"
    inclusions    TEXT NOT NULL,            -- JSON array of strings
    exclusions    TEXT NOT NULL,            -- JSON array of strings
    highlights    TEXT NOT NULL,            -- JSON array of strings
    source_url    TEXT,
    refreshed_at  TEXT NOT NULL,
    UNIQUE(insurer_id, plan_name),
    FOREIGN KEY (insurer_id) REFERENCES insurers(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS crawl_jobs (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    started_at        TEXT NOT NULL,
    finished_at       TEXT,
    status            TEXT NOT NULL,        -- 'running' | 'success' | 'failed' | 'cancelled'
    trigger           TEXT NOT NULL,        -- 'manual' | 'scheduled'
    insurers_total    INTEGER NOT NULL DEFAULT 0,
    insurers_crawled  INTEGER NOT NULL DEFAULT 0,
    plans_found       INTEGER NOT NULL DEFAULT 0,
    log               TEXT NOT NULL DEFAULT '[]' -- JSON array of log lines
  );
`);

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

export interface Plan {
  id: number;
  insurerId: number;
  insurerName: string;
  planName: string;
  category: string | null;
  sumOptions: string | null;
  inclusions: string[];
  exclusions: string[];
  highlights: string[];
  sourceUrl: string | null;
  refreshedAt: string;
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

// ---- Insurers --------------------------------------------------------------

const insInsurer = db.prepare(`
  INSERT OR IGNORE INTO insurers (name, type, website, active, created_at, updated_at)
  VALUES (@name, @type, @website, 1, @now, @now)
`);

export function seedInsurers(): void {
  const count = (db.prepare('SELECT COUNT(*) AS n FROM insurers').get() as { n: number }).n;
  if (count > 0) return;
  const now = new Date().toISOString();
  const tx = db.transaction(() => {
    for (const s of SEED_INSURERS) insInsurer.run({ ...s, now });
  });
  tx();
}

function rowToInsurer(r: Record<string, unknown>): Insurer {
  return {
    id: Number(r.id),
    name: String(r.name),
    type: String(r.type) as InsurerType,
    website: String(r.website),
    active: Number(r.active) === 1,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    planCount: r.plan_count == null ? undefined : Number(r.plan_count),
  };
}

export function listInsurers(opts: { activeOnly?: boolean } = {}): Insurer[] {
  const where = opts.activeOnly ? 'WHERE i.active = 1' : '';
  const rows = db
    .prepare(
      `SELECT i.*, (SELECT COUNT(*) FROM plans p WHERE p.insurer_id = i.id) AS plan_count
       FROM insurers i ${where} ORDER BY i.type, i.name`
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map(rowToInsurer);
}

export function getInsurer(id: number): Insurer | null {
  const r = db.prepare('SELECT * FROM insurers WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return r ? rowToInsurer(r) : null;
}

export function createInsurer(input: {
  name: string;
  type: InsurerType;
  website: string;
  active?: boolean;
}): Insurer {
  const now = new Date().toISOString();
  const info = db
    .prepare(
      `INSERT INTO insurers (name, type, website, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(input.name, input.type, input.website, input.active === false ? 0 : 1, now, now);
  return getInsurer(Number(info.lastInsertRowid))!;
}

export function updateInsurer(
  id: number,
  patch: Partial<{ name: string; type: InsurerType; website: string; active: boolean }>
): Insurer | null {
  const existing = getInsurer(id);
  if (!existing) return null;
  const merged = { ...existing, ...patch };
  db.prepare(
    `UPDATE insurers SET name = ?, type = ?, website = ?, active = ?, updated_at = ? WHERE id = ?`
  ).run(
    merged.name,
    merged.type,
    merged.website,
    merged.active ? 1 : 0,
    new Date().toISOString(),
    id
  );
  return getInsurer(id);
}

export function deleteInsurer(id: number): boolean {
  db.prepare('DELETE FROM plans WHERE insurer_id = ?').run(id);
  const info = db.prepare('DELETE FROM insurers WHERE id = ?').run(id);
  return info.changes > 0;
}

// ---- Plans -----------------------------------------------------------------

const upsertPlan = db.prepare(`
  INSERT INTO plans
    (insurer_id, insurer_name, plan_name, category, sum_options, inclusions, exclusions, highlights, source_url, refreshed_at)
  VALUES
    (@insurer_id, @insurer_name, @plan_name, @category, @sum_options, @inclusions, @exclusions, @highlights, @source_url, @refreshed_at)
  ON CONFLICT(insurer_id, plan_name) DO UPDATE SET
    category = excluded.category,
    sum_options = excluded.sum_options,
    inclusions = excluded.inclusions,
    exclusions = excluded.exclusions,
    highlights = excluded.highlights,
    source_url = excluded.source_url,
    refreshed_at = excluded.refreshed_at
`);

export interface PlanInput {
  planName: string;
  category?: string;
  sumOptions?: string;
  inclusions: string[];
  exclusions: string[];
  highlights: string[];
  sourceUrl?: string;
}

export function savePlans(insurer: Insurer, plans: PlanInput[]): number {
  const now = new Date().toISOString();
  const tx = db.transaction(() => {
    for (const p of plans) {
      if (!p.planName?.trim()) continue;
      upsertPlan.run({
        insurer_id: insurer.id,
        insurer_name: insurer.name,
        plan_name: p.planName.trim(),
        category: p.category ?? null,
        sum_options: p.sumOptions ?? null,
        inclusions: JSON.stringify(p.inclusions ?? []),
        exclusions: JSON.stringify(p.exclusions ?? []),
        highlights: JSON.stringify(p.highlights ?? []),
        source_url: p.sourceUrl ?? null,
        refreshed_at: now,
      });
    }
  });
  tx();
  return plans.filter((p) => p.planName?.trim()).length;
}

function rowToPlan(r: Record<string, unknown>): Plan {
  const arr = (v: unknown): string[] => {
    try {
      const p = JSON.parse(String(v ?? '[]'));
      return Array.isArray(p) ? p.map(String) : [];
    } catch {
      return [];
    }
  };
  return {
    id: Number(r.id),
    insurerId: Number(r.insurer_id),
    insurerName: String(r.insurer_name),
    planName: String(r.plan_name),
    category: (r.category as string | null) ?? null,
    sumOptions: (r.sum_options as string | null) ?? null,
    inclusions: arr(r.inclusions),
    exclusions: arr(r.exclusions),
    highlights: arr(r.highlights),
    sourceUrl: (r.source_url as string | null) ?? null,
    refreshedAt: String(r.refreshed_at),
  };
}

export function listPlans(opts: { insurerId?: number; limit?: number } = {}): Plan[] {
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (opts.insurerId != null) {
    clauses.push('insurer_id = ?');
    params.push(opts.insurerId);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const limit = opts.limit ?? 500;
  const rows = db
    .prepare(`SELECT * FROM plans ${where} ORDER BY insurer_name, plan_name LIMIT ?`)
    .all(...params, limit) as Array<Record<string, unknown>>;
  return rows.map(rowToPlan);
}

// ---- Crawl jobs ------------------------------------------------------------

export function startCrawlJob(
  trigger: 'manual' | 'scheduled',
  insurersTotal: number
): number {
  const info = db
    .prepare(
      `INSERT INTO crawl_jobs (started_at, status, trigger, insurers_total, insurers_crawled, plans_found, log)
       VALUES (?, 'running', ?, ?, 0, 0, '[]')`
    )
    .run(new Date().toISOString(), trigger, insurersTotal);
  return Number(info.lastInsertRowid);
}

export function updateCrawlJob(
  id: number,
  patch: Partial<{
    status: CrawlJob['status'];
    insurersCrawled: number;
    plansFound: number;
    logLine: string;
    finished: boolean;
  }>
): void {
  const row = db.prepare('SELECT * FROM crawl_jobs WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!row) return;
  const log: string[] = (() => {
    try {
      return JSON.parse(String(row.log ?? '[]'));
    } catch {
      return [];
    }
  })();
  if (patch.logLine) log.push(`${new Date().toISOString()}  ${patch.logLine}`);
  db.prepare(
    `UPDATE crawl_jobs SET
       status = ?, insurers_crawled = ?, plans_found = ?, log = ?, finished_at = ?
     WHERE id = ?`
  ).run(
    patch.status ?? String(row.status),
    patch.insurersCrawled ?? Number(row.insurers_crawled),
    patch.plansFound ?? Number(row.plans_found),
    JSON.stringify(log.slice(-200)),
    patch.finished ? new Date().toISOString() : (row.finished_at as string | null),
    id
  );
}

function rowToJob(r: Record<string, unknown>): CrawlJob {
  let log: string[] = [];
  try {
    const p = JSON.parse(String(r.log ?? '[]'));
    if (Array.isArray(p)) log = p.map(String);
  } catch {
    /* ignore */
  }
  return {
    id: Number(r.id),
    startedAt: String(r.started_at),
    finishedAt: (r.finished_at as string | null) ?? null,
    status: String(r.status) as CrawlJob['status'],
    trigger: String(r.trigger) as CrawlJob['trigger'],
    insurersTotal: Number(r.insurers_total),
    insurersCrawled: Number(r.insurers_crawled),
    plansFound: Number(r.plans_found),
    log,
  };
}

export function listCrawlJobs(limit = 20): CrawlJob[] {
  const rows = db
    .prepare('SELECT * FROM crawl_jobs ORDER BY id DESC LIMIT ?')
    .all(limit) as Array<Record<string, unknown>>;
  return rows.map(rowToJob);
}

export function getCrawlJob(id: number): CrawlJob | null {
  const r = db.prepare('SELECT * FROM crawl_jobs WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return r ? rowToJob(r) : null;
}

export function getRunningJob(): CrawlJob | null {
  const r = db.prepare("SELECT * FROM crawl_jobs WHERE status = 'running' ORDER BY id DESC LIMIT 1").get() as
    | Record<string, unknown>
    | undefined;
  return r ? rowToJob(r) : null;
}

export interface CatalogStats {
  insurers: number;
  activeInsurers: number;
  health: number;
  life: number;
  general: number;
  plans: number;
  lastCrawl: CrawlJob | null;
  analyses: number;
}

export function catalogStats(): CatalogStats {
  const one = (sql: string): number =>
    (db.prepare(sql).get() as { n: number }).n;
  const lastRow = db
    .prepare("SELECT * FROM crawl_jobs WHERE status != 'running' ORDER BY id DESC LIMIT 1")
    .get() as Record<string, unknown> | undefined;
  let analyses = 0;
  try {
    analyses = one('SELECT COUNT(*) AS n FROM analyses');
  } catch {
    /* analyses table may not exist yet */
  }
  return {
    insurers: one('SELECT COUNT(*) AS n FROM insurers'),
    activeInsurers: one('SELECT COUNT(*) AS n FROM insurers WHERE active = 1'),
    health: one("SELECT COUNT(*) AS n FROM insurers WHERE type = 'health'"),
    life: one("SELECT COUNT(*) AS n FROM insurers WHERE type = 'life'"),
    general: one("SELECT COUNT(*) AS n FROM insurers WHERE type = 'general'"),
    plans: one('SELECT COUNT(*) AS n FROM plans'),
    lastCrawl: lastRow ? rowToJob(lastRow) : null,
    analyses,
  };
}
