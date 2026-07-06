import { useState } from 'react';
import type {
  AnalysisResult,
  CustomerProfile,
  GroundingSource,
  UploadedPolicy,
} from '@/types';
import { estimateSumAssured } from '@/lib/sumAssured';
import { analyze, hasApiKey } from '@/lib/gemini';
import { buildOfflineRecommendation } from '@/lib/offline';
import PolicyForm from '@/components/PolicyForm';
import Results from '@/components/Results';
import Loader from '@/components/Loader';

type View =
  | { stage: 'form' }
  | { stage: 'loading'; reviewing: boolean }
  | {
      stage: 'result';
      result: AnalysisResult;
      sources: GroundingSource[];
      offline: boolean;
    }
  | { stage: 'error'; message: string };

export default function App() {
  const [view, setView] = useState<View>({ stage: 'form' });
  const [name, setName] = useState('');

  async function handleSubmit(
    profile: CustomerProfile,
    policy: UploadedPolicy | null
  ) {
    setName(profile.fullName);
    const estimate = estimateSumAssured(profile);

    // No key: give an immediate transparent offline recommendation.
    if (!hasApiKey) {
      if (policy) {
        setView({
          stage: 'error',
          message:
            'Reviewing an uploaded policy needs a Gemini API key. Add GEMINI_API_KEY to .env.local and restart, or continue without uploading for an offline recommendation.',
        });
        return;
      }
      setView({
        stage: 'result',
        result: buildOfflineRecommendation(profile, estimate),
        sources: [],
        offline: true,
      });
      return;
    }

    setView({ stage: 'loading', reviewing: Boolean(policy) });
    try {
      const { result, sources } = await analyze(profile, estimate, policy);
      setView({ stage: 'result', result, sources, offline: false });
    } catch (e) {
      setView({
        stage: 'error',
        message:
          e instanceof Error
            ? e.message
            : 'Something went wrong while analysing. Please try again.',
      });
    }
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="logo" aria-hidden>
            🛡️
          </div>
          <div>
            <div className="brand-name">KnowMyPolicy</div>
          </div>
          <div className="brand-tag">
            AI health-insurance advisor · India 🇮🇳
          </div>
        </div>
      </header>

      <main className="container">
        {view.stage === 'form' && (
          <>
            <section className="hero">
              <h1>Get the right health cover — and the best policy for it.</h1>
              <p>
                Tell us a few details (or upload your current policy). We’ll work
                out the right sum insured for your family and, using live web
                search, find the best Indian health-insurance plans — what’s
                covered, what isn’t, and why.
              </p>
            </section>
            {!hasApiKey && (
              <div className="banner warn">
                Running in <strong>offline mode</strong> — showing a transparent
                estimate from curated data. Add a{' '}
                <code>GEMINI_API_KEY</code> to <code>.env.local</code> to unlock
                live premiums, tailored top-5 plans and uploaded-policy review.
              </div>
            )}
            <PolicyForm onSubmit={handleSubmit} />
          </>
        )}

        {view.stage === 'loading' && <Loader reviewing={view.reviewing} />}

        {view.stage === 'result' && (
          <>
            {view.offline && (
              <div className="banner warn">
                Offline estimate (no API key). Premiums and a tailored top-5 need
                a <code>GEMINI_API_KEY</code>.
              </div>
            )}
            <div style={{ marginBottom: 16 }}>
              <button
                className="btn-ghost"
                onClick={() => setView({ stage: 'form' })}
              >
                ← Start over
              </button>
            </div>
            <Results
              result={view.result}
              sources={view.sources}
              customerName={name}
            />
          </>
        )}

        {view.stage === 'error' && (
          <>
            <div className="banner err">{view.message}</div>
            <button
              className="btn btn-primary"
              onClick={() => setView({ stage: 'form' })}
            >
              ← Back to form
            </button>
          </>
        )}
      </main>

      <footer className="site">
        KnowMyPolicy gives educational estimates, not financial advice. Always
        verify features and premiums on the insurer’s brochure and consult a
        licensed advisor before buying. · Powered by Gemini with Google Search.
      </footer>
    </div>
  );
}
