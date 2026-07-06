# KnowMyPolicy — AI Health-Insurance Analyzer for India 🇮🇳🛡️

A full-stack app that helps Indian customers find the **right sum insured** and
the **best health-insurance policy** for their family. The customer either
uploads their existing policy or fills in a few details, and the app uses
**Claude (`claude-opus-4-8`) with live web search** to produce a grounded,
personalised report. Every report is saved so it can be reopened later.

## Architecture (UI · API · Database)

```
Browser (React + Vite SPA)
   │  POST /api/analyze  (profile + optional policy file as base64)
   ▼
Backend (Node + Express + TypeScript)   ← the Anthropic key lives ONLY here
   ├─ Claude claude-opus-4-8 + web_search tool   → grounded analysis + sources
   │   (reads the uploaded policy PDF/image as a native document/image block)
   └─ SQLite (better-sqlite3)                     → saves every submission + report
```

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

## Build

```bash
# Frontend
npm run build             # type-checks + builds to dist/
# Backend
cd server && npm run build   # type-checks + builds to server/dist/
```

## Key files

| Path | Role |
| --- | --- |
| `server/src/claude.ts` | Claude + `web_search` agent, prompts, PDF/image input, JSON parsing |
| `server/src/db.ts` | SQLite schema + save/list/get queries |
| `server/src/index.ts` | Express routes: `/api/analyze`, `/api/estimate`, `/api/analyses` |
| `server/src/domain.ts` | Deterministic sum-assured heuristic (anchors the AI) |
| `src/lib/api.ts` | Frontend client for the backend |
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
