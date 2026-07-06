# KnowMyPolicy — AI Health-Insurance Analyzer for India 🇮🇳🛡️

A web app that helps Indian customers find the **right sum insured** and the
**best health-insurance policy** for their family. The customer either uploads
their existing policy or fills in a few details, and the app uses **Gemini with
live Google Search** to produce a grounded, personalised report.

## What it does

The customer provides:

- **Full name**
- **Date of birth** (used to age-load the recommendation)
- **PIN code** — the **city & state auto-populate** from the PIN, and the app
  infers the city tier (metro / Tier-2 / Tier-3) which drives the cover estimate
- **Who to insure** — Self · Self + Spouse · Self + Spouse + 1 Child ·
  Self + Spouse + 2 Children
- **Existing policy** (optional PDF/image upload)

The app then generates one of two reports:

### 1. If a policy IS uploaded — a full review

- The **right sum insured** for this family and whether the current cover is
  **adequate / underinsured / overinsured**, and *why*
- **What's good** about the uploaded policy
- **Gaps vs the market** — features missing/weaker here that other policies
  offer, naming those plans, with premium impact
- **Alternative & complementary policies** with details and premiums

### 2. If NO policy is uploaded — a recommendation

- The **right sum insured** and *why* (city cost, family size, age, ~14% Indian
  medical inflation)
- The **Top 5 policies** for this customer, best-first, each with what's
  **covered**, what's **not covered**, realistic **premium ranges**, and why
  it's among the best for them
- Practical tips on **how to choose**

Every factual claim is grounded with **live web search**, and the sources are
listed at the bottom of the report.

## How it works

```
React + Vite (TypeScript) single-page app
  |- PIN -> city/state/tier    api.postalpincode.in (free public API)
  |- Sum-assured estimate      deterministic heuristic (src/lib/sumAssured.ts)
  |                            -- city tier + family + age; anchors the AI
  |- AI analysis               Gemini 2.5 Flash + Google Search grounding
                               (multimodal: reads the uploaded policy PDF/image)
```

- `src/lib/sumAssured.ts` — transparent, offline cover estimate that also anchors
  the model.
- `src/lib/gemini.ts` — prompts + client for both flows; sends the uploaded file
  as multimodal input and forces a strict JSON response.
- `src/data/policies.ts` — curated snapshot of major Indian insurers used as an
  offline fallback and to ground the model.

## Run locally

**Prerequisites:** Node.js 18+

1. Install dependencies:
   ```bash
   npm install
   ```
2. Add your Gemini API key. Copy `.env.example` to `.env.local` and set:
   ```
   GEMINI_API_KEY=your_key_here
   ```
   Get a free key at <https://aistudio.google.com/apikey>.
3. Start the app:
   ```bash
   npm run dev
   ```

Without a key the app still runs in **offline mode**: it shows the deterministic
sum-insured estimate and a curated policy shortlist (no live premiums or
uploaded-policy review).

## Build

```bash
npm run build     # type-checks and builds to dist/
npm run preview   # serve the production build
```

## Security note

For simplicity (matching the Google AI Studio scaffold) the Gemini key is bundled
into the client at build time. For a public deployment, move the `analyze()` call
in `src/lib/gemini.ts` behind a small serverless function / API route so the key
never ships to the browser.

## Disclaimer

KnowMyPolicy provides **educational estimates, not financial advice**. Premiums
and features vary and change often — always verify on the insurer's brochure /
policy wording and consult a licensed advisor before buying.
