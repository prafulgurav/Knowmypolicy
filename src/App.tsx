import { useEffect, useState } from 'react';
import type {
  AnalysisResult,
  CustomerProfile,
  GroundingSource,
  UploadedPolicy,
} from '@/types';
import { estimateSumAssured } from '@/lib/sumAssured';
import { buildOfflineRecommendation } from '@/lib/offline';
import {
  analyze,
  getAnalysis,
  getHealth,
  listAnalyses,
  type HistoryItem,
} from '@/lib/api';
import PolicyForm from '@/components/PolicyForm';
import Results from '@/components/Results';
import Loader from '@/components/Loader';
import HistoryPanel from '@/components/HistoryPanel';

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
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  async function refreshHistory() {
    setHistory(await listAnalyses());
  }

  useEffect(() => {
    getHealth().then((h) => setAiConfigured(h.aiConfigured));
    refreshHistory();
  }, []);

  async function handleSubmit(
    profile: CustomerProfile,
    policy: UploadedPolicy | null
  ) {
    setName(profile.fullName);
    const estimate = estimateSumAssured(profile);

    // Backend has no AI key: instant transparent offline recommendation.
    if (aiConfigured === false) {
      if (policy) {
        setView({
          stage: 'error',
          message:
            'Reviewing an uploaded policy needs the backend configured with ANTHROPIC_API_KEY. Add it to server/.env and restart the server, or continue without uploading for an offline recommendation.',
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
      const data = await analyze(profile, policy);
      if (data.error || !data.result) {
        // Server reachable but AI not configured / failed — offline fallback.
        if (!policy) {
          setView({
            stage: 'result',
            result: buildOfflineRecommendation(profile, estimate),
            sources: [],
            offline: true,
          });
        } else {
          setView({ stage: 'error', message: data.error ?? 'Analysis failed.' });
        }
        return;
      }
      setView({
        stage: 'result',
        result: data.result,
        sources: data.sources ?? [],
        offline: false,
      });
      refreshHistory();
    } catch (e) {
      setView({
        stage: 'error',
        message:
          e instanceof Error
            ? e.message
            : 'Could not reach the analysis service. Is the backend running?',
      });
    }
  }

  async function openHistory(id: number) {
    const full = await getAnalysis(id);
    if (!full) {
      setView({ stage: 'error', message: 'That report could not be loaded.' });
      return;
    }
    setName(full.profile.fullName);
    setView({
      stage: 'result',
      result: full.result,
      sources: full.sources,
      offline: false,
    });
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
                out the right sum insured for your family and, using Claude with
                live web search, find the best Indian health-insurance plans —
                what’s covered, what isn’t, and why.
              </p>
            </section>
            {aiConfigured === false && (
              <div className="banner warn">
                Backend is running in <strong>offline mode</strong> — showing a
                transparent estimate from curated data. Set{' '}
                <code>ANTHROPIC_API_KEY</code> in <code>server/.env</code> to
                unlock live premiums, a tailored top-5, and uploaded-policy
                review.
              </div>
            )}
            <div className="layout">
              <div>
                <PolicyForm onSubmit={handleSubmit} />
              </div>
              <HistoryPanel items={history} onOpen={openHistory} />
            </div>
          </>
        )}

        {view.stage === 'loading' && <Loader reviewing={view.reviewing} />}

        {view.stage === 'result' && (
          <>
            {view.offline && (
              <div className="banner warn">
                Offline estimate (backend AI not configured). Premiums and a
                tailored top-5 need <code>ANTHROPIC_API_KEY</code> on the server.
              </div>
            )}
            <div style={{ marginBottom: 16 }}>
              <button
                className="btn-ghost"
                onClick={() => {
                  refreshHistory();
                  setView({ stage: 'form' });
                }}
              >
                ← New analysis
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
        licensed advisor before buying. · Powered by Claude with web search.
      </footer>
    </div>
  );
}
