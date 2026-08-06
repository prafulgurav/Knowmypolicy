# KnowMyPolicy — AI Insurance Analyzer for India 🇮🇳🛡️

A full-stack app that helps Indian customers find the **right sum insured** and
the **best insurance policy** for their family across the whole IRDAI-registered
market (health & life). The customer either uploads their existing policy or
fills in a few details, and the app uses **Claude (`claude-opus-4-8`) with live
web search** to produce a grounded, personalised report — readable **in their
own language** and shareable on **WhatsApp / email**. Every report is saved so
it can be reopened later.

It ships with a modern **landing page**, an **admin console** (RBAC) to manage
the insurer directory, and a **monthly crawl job** that refreshes each insurer's
plan catalogue (inclusions, exclusions, sum-insured options) from their website.

## What's inside

- **Landing page** — features, how-it-works, live stats and testimonials, with a
  clear "Analyse my policy" / "I'm new to insurance" entry.
- **Customer flow** — "Do you already have a policy?" → upload & review, or a
  few questions (DOB, PIN code → city/state/tier, who to insure) → recommendation.
- **Vernacular** — read the full AI report in Hindi, Marathi, Tamil, Telugu,
  Bengali, Gujarati, Kannada, Malayalam or Punjabi (AI-translated on demand).
- **Share** — one-tap WhatsApp / email / copy of a report summary.
- **Admin console** (`/#/admin`, RBAC) — configure the insurer directory (name,
  website, type), run the monthly crawl on demand, watch live progress, and see
  last-run stats: websites crawled and plans catalogued.
- **Monthly data pipeline** — seeded from the IRDAI health & life insurer
  directories, then refreshed monthly via a cron job that discovers each
  insurer's plans with Claude + web search.

## Architecture (UI · API · Database)

```
Browser (React + Vite SPA)  — landing · analyze · admin, hash-routed, i18n
   │  POST /api/analyze  (profile + optional policy file as base64)
   │  POST /api/translate · GET /api/public/stats · /api/admin/* (bearer token)
   ▼
Backend (Node + Express + TypeScript)   ← the Anthropic key lives ONLY here
   ├─ Claude claude-opus-4-8 + web_search tool   → grounded analysis + sources
   │   (reads the uploaded policy PDF/image as a native document/image block)
   ├─ Crawler (node-cron, monthly)               → per-insurer plan discovery
   └─ SQLite (better-sqlite3)                     → analyses · insurers · plans · crawl_jobs
```

> **Note on the data source:** the customer spec referenced Gemini; this build
> uses **Claude with the server-side `web_search` tool** for grounded, cited
> analysis. The analysis layer (`server/src/claude.ts`) is isolated behind
> `analyze()` / `discoverPlans()` / `translateResult()`, so the provider can be
> swapped without touching the routes or UI.

- **UI** — `src/` : React + Vite SPA. The PIN code auto-fills city/state/tier,
  a segmented control picks the family, and policies drag-drop in. A **Recent
  reports** sidebar lists saved analyses and reopens them.
- **API** — `server/` : Express + TypeScript. Holds `ANTHROPIC_API_KEY`, calls
  Claude with the server-side `web_search` tool (handling the `pause_turn`
  resume loop), reads uploaded PDFs/images, and returns strict JSON + sources.
- **Database** — SQLite via `better-sqlite3`. Stores each customer profile, the
  deterministic estimate, the AI result, and the grounding sources; exposes
  `GET /api/analyses` and `GET /api/analyses/:id`.

## What it produces

The customer provides: **Full name**, **Date of birth**, **PIN code** (city &
state auto-populate; tier drives the cover estimate), **gross monthly income**
(optional — sizes the cover), **who to insure** (Self · Self + Spouse · Self +
Spouse + 1 Child · Self + Spouse + 2 Children), and optionally uploads their
**existing policy** (PDF/image).

### How the "right sum assured" is derived

The recommendation is grounded in **what a serious hospitalisation costs in the
customer's city**, cross-checked against income (`src/lib/sumAssured.ts` /
`server/src/domain.ts`):

1. **Medical need** — the typical all-in cost of one major hospitalisation
   (major surgery / ICU / first-line cardiac or cancer care) in that city tier,
   ×1.5 to absorb a bad year + ~14% medical inflation, scaled for family size
   and the primary member's age.
2. **Income need** — health cover should be ≥ ~50% of annual income (more for
   high earners) so a long illness doesn't erode savings.

`recommended = round-to-band( max(medicalNeed, incomeNeed) )`, and the report
explains which factor drove the number. With live analysis, Claude searches the
customer's specific city's treatment costs to refine it further.

**1. If a policy IS uploaded — a full review**
- The **right sum insured** and whether the current cover is **adequate /
  underinsured / overinsured**, and why
- **What's good** about the uploaded policy
- **Gaps vs the market** — missing/weaker features, which plans do them better,
  and premium impact
- **Alternative & complementary policies** with premiums

**2. If NO policy is uploaded — a recommendation**
- The **right sum insured** and why (city cost, family size, age, ~14% medical
  inflation)
- The **Top 5 policies**, best-first, each with what's **covered**, what's
  **not**, realistic **premium ranges**, and why it fits
- Practical **how-to-choose** tips

Every factual claim is grounded with **live web search**; sources are listed in
the report.

## Run locally

**Prerequisites:** Node.js 18+

### 1. Backend

```bash
cd server
npm install
cp .env.example .env      # then set ANTHROPIC_API_KEY=sk-ant-...
npm run dev               # http://localhost:8787
```

Get an Anthropic API key from <https://console.anthropic.com>.

### 2. Frontend (in a second terminal)

```bash
npm install
npm run dev               # http://localhost:5173  (proxies /api → :8787)
```

Open the frontend URL. Without a backend key the app still runs in **offline
mode**: it shows the deterministic sum-insured estimate and a curated policy
shortlist (no live premiums or uploaded-policy review).

## Admin console

Open `/#/admin` and sign in (defaults from the spec, override via env):

| | |
| --- | --- |
| Username | `prafulgurav` |
| Password | `Bajaj@123` |

Set `ADMIN_USERNAME` / `ADMIN_PASSWORD` in `server/.env` to change them. From the
console you can add/edit/remove insurers (name, website, type), activate/deactivate
them, **run the monthly crawl on demand** with live progress, and see stats:
insurers by type, plans catalogued, analyses run, and last-run details.

## Monthly data pipeline

On first boot the DB is **seeded** from the IRDAI directories
([health](https://old.irdai.gov.in/ADMINCMS/cms/NormalData_Layout.aspx?page=PageNo264&mid=3.2.10),
[life](https://old.irdai.gov.in/ADMINCMS/cms/NormalData_Layout.aspx?page=PageNo129&mid=3.1.9)).
A **`node-cron`** job (default `0 3 1 * *` — 03:00 on the 1st) then walks every
active insurer, uses Claude + web search to discover its current retail plans
(inclusions, exclusions, sum-insured options, source URL) and upserts them into
`plans`. Progress is tracked in `crawl_jobs`; admins can also trigger it manually.
Tune with `CRAWL_CRON`, `CRAWL_SCHEDULE_ENABLED`, `CRAWL_DELAY_MS`,
`CRAWL_MAX_INSURERS` (see `server/.env.example`).

## Build

```bash
# Frontend
npm run build             # type-checks + builds to dist/
# Backend
cd server && npm run build   # type-checks + builds to server/dist/
```

## Deploy to Google Cloud Run

The included multi-stage `Dockerfile` builds the SPA and API into one image that
serves both from a single origin (API on `/api/*`, SPA everywhere else) and
listens on `$PORT`.

```bash
gcloud run deploy knowmypolicy \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --set-env-vars ANTHROPIC_API_KEY=sk-ant-...,ADMIN_PASSWORD=change-me
```

> SQLite is stored on the container's ephemeral disk, so catalogue/analysis data
> resets on each new revision/instance. For durable, multi-instance storage,
> mount a volume for `DB_PATH` (e.g. a Cloud Run volume / GCS FUSE) or migrate
> the stores in `server/src/*` to Cloud SQL. Run with `--min-instances=1` so the
> monthly cron reliably fires.

## Key files

| Path | Role |
| --- | --- |
| `server/src/claude.ts` | Claude + `web_search`: `analyze()`, `discoverPlans()`, `translateResult()` |
| `server/src/db.ts` | SQLite connection + analyses save/list/get |
| `server/src/catalog.ts` | Insurers · plans · crawl_jobs schema + queries + stats |
| `server/src/crawler.ts` | Monthly crawl orchestration + progress tracking |
| `server/src/insurersSeed.ts` | IRDAI health & life insurer seed list |
| `server/src/auth.ts` | Admin login (RBAC) + bearer-token middleware |
| `server/src/index.ts` | Express routes: customer, `/api/translate`, `/api/admin/*`, cron, SPA serving |
| `server/src/domain.ts` | Deterministic sum-assured heuristic (anchors the AI) |
| `src/App.tsx` · `src/lib/router.ts` | Hash router shell + top nav + language switcher |
| `src/pages/` | `Landing.tsx` · `Analyze.tsx` · `Admin.tsx` |
| `src/lib/i18n.tsx` | Vernacular UI strings + language context |
| `src/components/Share.tsx` | WhatsApp / email / copy sharing |
| `src/lib/api.ts` | Frontend client (customer + admin + translate) |
| `src/lib/sumAssured.ts` | Same heuristic on the client for the instant estimate |
| `src/data/policies.ts` | Curated Indian insurer snapshot (offline fallback) |

## Security note

The Anthropic key never reaches the browser — it lives on the backend, and the
frontend only calls `/api`. For production, deploy the API behind HTTPS and put
the SPA and API on the same origin (or set `VITE_API_BASE`).

## Disclaimer

KnowMyPolicy provides **educational estimates, not financial advice**. Premiums
and features vary and change often — always verify on the insurer's brochure /
policy wording and consult a licensed advisor before buying.
