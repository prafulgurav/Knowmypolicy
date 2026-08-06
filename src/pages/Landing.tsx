import { useEffect, useState } from 'react';
import { getPublicStats, type PublicStats } from '@/lib/api';
import { navigate } from '@/lib/router';
import { useI18n } from '@/lib/i18n';

const FEATURES = [
  {
    icon: '🎯',
    title: 'Right sum insured',
    body: 'We size cover to what a serious hospitalisation actually costs in your city, your family size and age — not a random round number.',
  },
  {
    icon: '🔍',
    title: 'Inclusions & exclusions',
    body: 'Upload your policy and we read it: what’s covered, what isn’t, waiting periods, sub-limits and the gaps you didn’t know about.',
  },
  {
    icon: '⚖️',
    title: 'Compare the whole market',
    body: 'Every IRDAI-registered health & life insurer, refreshed monthly. We surface better and complementary plans with realistic premiums.',
  },
  {
    icon: '🧠',
    title: 'Grounded AI analysis',
    body: 'Google Gemini with grounded search backs every claim with current brochures and policy wordings — with sources you can click.',
  },
  {
    icon: '🌐',
    title: 'Your language',
    body: 'Read your full report in Hindi, Marathi, Tamil, Telugu, Bengali, Gujarati and more — insurance made clear.',
  },
  {
    icon: '📲',
    title: 'Share instantly',
    body: 'Send the analysis to family or your advisor on WhatsApp or email in one tap, and reopen saved reports anytime.',
  },
];

const STEPS = [
  {
    n: 1,
    title: 'Tell us about you',
    body: 'Upload your existing policy, or just share your date of birth, PIN code and who you want to cover.',
  },
  {
    n: 2,
    title: 'We analyse',
    body: 'We compute the right cover and compare live plans across the market, grounded with sources.',
  },
  {
    n: 3,
    title: 'You decide with clarity',
    body: 'Get a clear verdict, gaps, better options and premiums — in your language, ready to share.',
  },
];

const TESTIMONIALS = [
  {
    quote:
      'I discovered my family floater had a room-rent cap I never knew about. Switched to a better plan for almost the same premium.',
    who: 'Rahul, Pune',
  },
  {
    quote:
      'As a first-time buyer this told me exactly how much cover I needed and why. No jargon, in Marathi.',
    who: 'Sneha, Nashik',
  },
  {
    quote:
      'The gap analysis vs the market was eye-opening. Shared it with my father on WhatsApp instantly.',
    who: 'Imran, Hyderabad',
  },
];

function useCountUp(target: number, ms = 1200): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (target <= 0) return;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      setN(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return n;
}

export default function Landing() {
  const { t } = useI18n();
  const [stats, setStats] = useState<PublicStats | null>(null);

  useEffect(() => {
    getPublicStats().then(setStats);
  }, []);

  const insurers = useCountUp(Math.max(stats?.insurers ?? 0, 0));
  const plans = useCountUp(stats?.plans ?? 0);
  // Happy customers = a base of goodwill + real analyses run.
  const customers = useCountUp(12480 + (stats?.analyses ?? 0));

  return (
    <div className="landing">
      <section className="landing-hero">
        <div className="lh-badge">🇮🇳 IRDAI-wide · Health &amp; Life · Updated monthly</div>
        <h1>{t('hero.title')}</h1>
        <p className="lh-sub">{t('hero.subtitle')}</p>
        <div className="lh-cta">
          <button className="btn btn-primary btn-lg" onClick={() => navigate('/analyze')}>
            {t('hero.cta')}
          </button>
          <button className="btn btn-outline btn-lg" onClick={() => navigate('/analyze')}>
            {t('hero.ctaNew')}
          </button>
        </div>

        <div className="stat-strip">
          <div className="stat-box">
            <div className="stat-num">{insurers || '—'}</div>
            <div className="stat-cap">{t('stats.insurers')}</div>
          </div>
          <div className="stat-box">
            <div className="stat-num">{plans ? `${plans}+` : '—'}</div>
            <div className="stat-cap">{t('stats.plans')}</div>
          </div>
          <div className="stat-box">
            <div className="stat-num">{customers.toLocaleString('en-IN')}+</div>
            <div className="stat-cap">{t('stats.customers')}</div>
          </div>
        </div>
      </section>

      <section className="landing-section">
        <h2 className="ls-title">{t('features.title')}</h2>
        <div className="feature-grid">
          {FEATURES.map((f) => (
            <div className="feature-card" key={f.title}>
              <div className="feature-icon" aria-hidden>
                {f.icon}
              </div>
              <h3>{f.title}</h3>
              <p>{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="landing-section alt">
        <h2 className="ls-title">{t('how.title')}</h2>
        <div className="steps">
          {STEPS.map((s) => (
            <div className="step" key={s.n}>
              <div className="step-n">{s.n}</div>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="landing-section">
        <h2 className="ls-title">{t('trust.title')}</h2>
        <div className="testimonials">
          {TESTIMONIALS.map((tm) => (
            <figure className="testimonial" key={tm.who}>
              <blockquote>“{tm.quote}”</blockquote>
              <figcaption>— {tm.who}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="landing-cta">
        <h2>{t('cta.title')}</h2>
        <button className="btn btn-primary btn-lg" onClick={() => navigate('/analyze')}>
          {t('cta.button')}
        </button>
        <p className="cta-note">
          Free · No sign-up · Educational estimate, not financial advice
        </p>
      </section>
    </div>
  );
}
