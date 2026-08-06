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
  translateReport,
  type HistoryItem,
} from '@/lib/api';
import { LANGUAGES, useI18n } from '@/lib/i18n';
import PolicyForm from '@/components/PolicyForm';
import Results from '@/components/Results';
import Loader from '@/components/Loader';
import HistoryPanel from '@/components/HistoryPanel';
import Share from '@/components/Share';

type Mode = 'existing' | 'new';

type View =
  | { stage: 'intro' }
  | { stage: 'form'; mode: Mode }
  | { stage: 'loading'; reviewing: boolean }
  | {
      stage: 'result';
      result: AnalysisResult;
      sources: GroundingSource[];
      offline: boolean;
    }
  | { stage: 'error'; message: string };

export default function Analyze() {
  const { t } = useI18n();
  const [view, setView] = useState<View>({ stage: 'intro' });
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

  async function handleSubmit(profile: CustomerProfile, policy: UploadedPolicy | null) {
    setName(profile.fullName);
    const estimate = estimateSumAssured(profile);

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
    setView({ stage: 'result', result: full.result, sources: full.sources, offline: false });
  }

  return (
    <>
      {view.stage === 'intro' && (
        <IntroChoice
          onPick={(mode) => setView({ stage: 'form', mode })}
          history={history}
          onOpen={openHistory}
        />
      )}

      {view.stage === 'form' && (
        <>
          <div className="page-head">
            <button className="btn-ghost" onClick={() => setView({ stage: 'intro' })}>
              ← {t('form.back')}
            </button>
            <h2>
              {view.mode === 'existing'
                ? 'Review my existing policy'
                : 'Recommend the right cover for me'}
            </h2>
          </div>
          {aiConfigured === false && (
            <div className="banner warn">
              Backend is in <strong>offline mode</strong> — showing a transparent estimate
              from curated data. Set <code>ANTHROPIC_API_KEY</code> on the server to unlock
              live premiums, a tailored top-5, and uploaded-policy review.
            </div>
          )}
          <div className="layout">
            <div>
              <PolicyForm onSubmit={handleSubmit} mode={view.mode} />
            </div>
            <HistoryPanel items={history} onOpen={openHistory} />
          </div>
        </>
      )}

      {view.stage === 'loading' && <Loader reviewing={view.reviewing} />}

      {view.stage === 'result' && (
        <ResultView
          result={view.result}
          sources={view.sources}
          offline={view.offline}
          name={name}
          onNew={() => {
            refreshHistory();
            setView({ stage: 'intro' });
          }}
        />
      )}

      {view.stage === 'error' && (
        <>
          <div className="banner err">{view.message}</div>
          <button className="btn btn-primary" onClick={() => setView({ stage: 'intro' })}>
            ← Start over
          </button>
        </>
      )}
    </>
  );
}

function IntroChoice({
  onPick,
  history,
  onOpen,
}: {
  onPick: (mode: Mode) => void;
  history: HistoryItem[];
  onOpen: (id: number) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="layout">
      <div>
        <section className="hero compact">
          <h1>{t('intro.title')}</h1>
          <p>{t('intro.question')}</p>
        </section>
        <div className="choice-grid">
          <button className="choice-card" onClick={() => onPick('existing')}>
            <div className="choice-emoji" aria-hidden>
              📄
            </div>
            <h3>{t('intro.haveTitle')}</h3>
            <p>{t('intro.haveDesc')}</p>
            <span className="choice-go">{t('nav.analyze')} →</span>
          </button>
          <button className="choice-card" onClick={() => onPick('new')}>
            <div className="choice-emoji" aria-hidden>
              ✨
            </div>
            <h3>{t('intro.newTitle')}</h3>
            <p>{t('intro.newDesc')}</p>
            <span className="choice-go">{t('hero.ctaNew')} →</span>
          </button>
        </div>
      </div>
      <HistoryPanel items={history} onOpen={onOpen} />
    </div>
  );
}

function ResultView({
  result,
  sources,
  offline,
  name,
  onNew,
}: {
  result: AnalysisResult;
  sources: GroundingSource[];
  offline: boolean;
  name: string;
  onNew: () => void;
}) {
  const { t, lang } = useI18n();
  const [shown, setShown] = useState<AnalysisResult>(result);
  const [translating, setTranslating] = useState(false);
  const [langShown, setLangShown] = useState('en');

  async function doTranslate(code: string) {
    setLangShown(code);
    if (code === 'en') {
      setShown(result);
      return;
    }
    setTranslating(true);
    try {
      setShown(await translateReport(result, code));
    } catch {
      setShown(result);
    } finally {
      setTranslating(false);
    }
  }

  // If the user picked a vernacular UI language, offer the report in it too.
  useEffect(() => {
    if (lang !== 'en' && langShown === 'en' && !offline) doTranslate(lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      {offline && (
        <div className="banner warn">
          Offline estimate (backend AI not configured). Premiums and a tailored top-5 need{' '}
          <code>ANTHROPIC_API_KEY</code> on the server.
        </div>
      )}
      <div className="result-toolbar">
        <button className="btn-ghost" onClick={onNew}>
          ← {t('report.new')}
        </button>
        <div className="toolbar-right">
          <label className="translate-picker">
            <span>{translating ? t('report.translating') : t('report.translate')}</span>
            <select
              value={langShown}
              disabled={translating}
              onChange={(e) => doTranslate(e.target.value)}
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
          <Share result={shown} customerName={name} />
        </div>
      </div>
      <Results result={shown} sources={sources} customerName={name} />
    </>
  );
}
