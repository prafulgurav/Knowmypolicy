import { navigate, useRoute } from '@/lib/router';
import { I18nProvider, LANGUAGES, useI18n } from '@/lib/i18n';
import Landing from '@/pages/Landing';
import Analyze from '@/pages/Analyze';
import Admin from '@/pages/Admin';

function LanguageSwitcher() {
  const { lang, setLang, t } = useI18n();
  return (
    <label className="lang-switch" title={t('nav.language')}>
      <span aria-hidden>🌐</span>
      <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label={t('nav.language')}>
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function TopBar() {
  const route = useRoute();
  const { t } = useI18n();
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <button className="brand" onClick={() => navigate('/')}>
          <span className="logo" aria-hidden>
            🛡️
          </span>
          <span className="brand-name">KnowMyPolicy</span>
        </button>
        <nav className="topnav">
          <button className={route === '/' ? 'active' : ''} onClick={() => navigate('/')}>
            {t('nav.home')}
          </button>
          <button
            className={route === '/analyze' ? 'active' : ''}
            onClick={() => navigate('/analyze')}
          >
            {t('nav.analyze')}
          </button>
          <button className={route === '/admin' ? 'active' : ''} onClick={() => navigate('/admin')}>
            {t('nav.admin')}
          </button>
          <LanguageSwitcher />
        </nav>
      </div>
    </header>
  );
}

function Shell() {
  const route = useRoute();
  return (
    <div className="app">
      <TopBar />
      <main className={`container${route === '/' ? ' wide' : ''}`}>
        {route === '/' && <Landing />}
        {route === '/analyze' && <Analyze />}
        {route === '/admin' && <Admin />}
      </main>
      <footer className="site">
        KnowMyPolicy gives educational estimates, not financial advice. Always verify features
        and premiums on the insurer’s brochure and consult a licensed advisor before buying. ·
        Data across IRDAI-registered insurers, refreshed monthly · Powered by Google Gemini
        with grounded search.
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <Shell />
    </I18nProvider>
  );
}
