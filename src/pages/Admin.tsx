import { useEffect, useRef, useState } from 'react';
import {
  adminCheck,
  adminCreateInsurer,
  adminDeleteInsurer,
  adminGetStats,
  adminListInsurers,
  adminListJobs,
  adminLogin,
  adminLogout,
  adminRunCrawl,
  adminUpdateInsurer,
  type AdminStats,
  type CrawlJob,
  type Insurer,
  type InsurerType,
} from '@/lib/api';

export default function Admin() {
  const [authed, setAuthed] = useState<boolean | null>(null);

  useEffect(() => {
    adminCheck().then(setAuthed);
  }, []);

  if (authed === null) return <div className="admin-loading">Checking session…</div>;
  if (!authed) return <Login onDone={() => setAuthed(true)} />;
  return <Dashboard onLogout={() => setAuthed(false)} />;
}

function Login({ onDone }: { onDone: () => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await adminLogin(username, password);
    setBusy(false);
    if ('error' in res) {
      setError(res.error);
      return;
    }
    onDone();
  }

  return (
    <div className="admin-login">
      <form className="card card-pad admin-login-card" onSubmit={submit}>
        <h2>🔐 Admin sign in</h2>
        <p className="muted">Manage insurers, run the monthly data refresh and view stats.</p>
        <div className="field">
          <label htmlFor="u">Username</label>
          <input id="u" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
        </div>
        <div className="field">
          <label htmlFor="p">Password</label>
          <input
            id="p"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        </div>
        {error && <div className="banner err">{error}</div>}
        <button className="btn btn-primary" disabled={busy || !username || !password}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [aiConfigured, setAiConfigured] = useState(true);
  const [insurers, setInsurers] = useState<Insurer[]>([]);
  const [jobs, setJobs] = useState<CrawlJob[]>([]);
  const [msg, setMsg] = useState('');
  const poll = useRef<ReturnType<typeof setInterval> | null>(null);

  async function refresh() {
    try {
      const [{ stats, aiConfigured }, ins, js] = await Promise.all([
        adminGetStats(),
        adminListInsurers(),
        adminListJobs(),
      ]);
      setStats(stats);
      setAiConfigured(aiConfigured);
      setInsurers(ins);
      setJobs(js);
    } catch {
      // token expired
      await adminLogout();
      onLogout();
    }
  }

  useEffect(() => {
    refresh();
    return () => {
      if (poll.current) clearInterval(poll.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const running = jobs.find((j) => j.status === 'running') ?? null;

  // Poll while a crawl is running.
  useEffect(() => {
    if (running && !poll.current) {
      poll.current = setInterval(refresh, 4000);
    } else if (!running && poll.current) {
      clearInterval(poll.current);
      poll.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running?.id, running?.status]);

  async function runCrawl() {
    setMsg('');
    const res = await adminRunCrawl();
    if ('error' in res) setMsg(res.error);
    else setMsg(`Started crawl job #${res.jobId}.`);
    refresh();
  }

  async function logout() {
    await adminLogout();
    onLogout();
  }

  return (
    <div className="admin">
      <div className="admin-head">
        <h2>Admin console</h2>
        <div className="admin-head-actions">
          <button className="btn-ghost" onClick={refresh}>
            ↻ Refresh
          </button>
          <button className="btn-ghost" onClick={logout}>
            Sign out
          </button>
        </div>
      </div>

      {!aiConfigured && (
        <div className="banner warn">
          <code>ANTHROPIC_API_KEY</code> is not set on the server — the monthly crawl and
          analysis are disabled until it is configured.
        </div>
      )}

      <div className="admin-stat-grid">
        <StatCard label="Insurers" value={stats?.insurers ?? '—'} sub={`${stats?.activeInsurers ?? 0} active`} />
        <StatCard label="Health / Life / General" value={`${stats?.health ?? 0} / ${stats?.life ?? 0} / ${stats?.general ?? 0}`} sub="by type" />
        <StatCard label="Plans catalogued" value={stats?.plans ?? '—'} sub="across all insurers" />
        <StatCard label="Analyses run" value={stats?.analyses ?? '—'} sub="customer reports" />
      </div>

      <div className="card card-pad crawl-panel">
        <div className="crawl-head">
          <div>
            <h3>Monthly data refresh</h3>
            <p className="muted">
              Crawls every active insurer’s website and refreshes its plan catalogue
              (inclusions, exclusions, sum-insured options). Runs automatically monthly; run
              it on demand here.
            </p>
          </div>
          <button className="btn btn-primary" onClick={runCrawl} disabled={!!running || !aiConfigured}>
            {running ? 'Crawl running…' : '▶ Run crawl now'}
          </button>
        </div>
        {msg && <div className="banner info">{msg}</div>}

        {running && (
          <div className="crawl-progress">
            <div className="progress-bar">
              <div
                className="progress-fill"
                style={{
                  width: `${running.insurersTotal ? (running.insurersCrawled / running.insurersTotal) * 100 : 0}%`,
                }}
              />
            </div>
            <div className="muted small">
              {running.insurersCrawled}/{running.insurersTotal} insurers · {running.plansFound}{' '}
              plans found
            </div>
          </div>
        )}

        <LastRun jobs={jobs} />
      </div>

      <InsurerManager insurers={insurers} onChange={refresh} />

      <JobHistory jobs={jobs} />
    </div>
  );
}

function StatCard({ label, value, sub }: { label: string; value: string | number; sub: string }) {
  return (
    <div className="admin-stat">
      <div className="as-value">{value}</div>
      <div className="as-label">{label}</div>
      <div className="as-sub">{sub}</div>
    </div>
  );
}

function fmt(dt: string | null): string {
  if (!dt) return '—';
  const d = new Date(dt);
  return Number.isNaN(d.getTime()) ? dt : d.toLocaleString('en-IN');
}

function LastRun({ jobs }: { jobs: CrawlJob[] }) {
  const last = jobs.find((j) => j.status !== 'running');
  if (!last) return <p className="muted small">No crawl has run yet.</p>;
  return (
    <div className="last-run">
      <div className="lr-row">
        <span className={`job-pill job-${last.status}`}>{last.status}</span>
        <span className="muted small">
          Last run #{last.id} ({last.trigger}) · {fmt(last.finishedAt ?? last.startedAt)}
        </span>
      </div>
      <div className="muted small">
        {last.insurersCrawled}/{last.insurersTotal} websites crawled · {last.plansFound} plans
        stored
      </div>
    </div>
  );
}

const TYPES: InsurerType[] = ['health', 'life', 'general'];

function InsurerManager({ insurers, onChange }: { insurers: Insurer[]; onChange: () => void }) {
  const [name, setName] = useState('');
  const [type, setType] = useState<InsurerType>('health');
  const [website, setWebsite] = useState('');
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | InsurerType>('all');

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await adminCreateInsurer({ name: name.trim(), type, website: website.trim() });
      setName('');
      setWebsite('');
      onChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add insurer.');
    }
  }

  async function toggle(i: Insurer) {
    await adminUpdateInsurer(i.id, { active: !i.active }).catch(() => {});
    onChange();
  }

  async function remove(i: Insurer) {
    if (!confirm(`Remove ${i.name}? This deletes its ${i.planCount ?? 0} plans too.`)) return;
    await adminDeleteInsurer(i.id).catch(() => {});
    onChange();
  }

  const shown = insurers.filter((i) => filter === 'all' || i.type === filter);

  return (
    <div className="card card-pad">
      <div className="im-head">
        <h3>Insurer configuration</h3>
        <div className="im-filter">
          {(['all', ...TYPES] as const).map((f) => (
            <button
              key={f}
              className={`chip${filter === f ? ' active' : ''}`}
              onClick={() => setFilter(f)}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <form className="insurer-add" onSubmit={add}>
        <input placeholder="Insurer name" value={name} onChange={(e) => setName(e.target.value)} />
        <select value={type} onChange={(e) => setType(e.target.value as InsurerType)}>
          {TYPES.map((tp) => (
            <option key={tp} value={tp}>
              {tp}
            </option>
          ))}
        </select>
        <input
          placeholder="https://insurer-website.com"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
        <button className="btn btn-primary" disabled={!name.trim() || !website.trim()}>
          + Add
        </button>
      </form>
      {error && <div className="banner err">{error}</div>}

      <div className="insurer-table-wrap">
        <table className="insurer-table">
          <thead>
            <tr>
              <th>Insurer</th>
              <th>Type</th>
              <th>Website</th>
              <th>Plans</th>
              <th>Active</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((i) => (
              <tr key={i.id} className={i.active ? '' : 'inactive'}>
                <td>{i.name}</td>
                <td>
                  <span className={`type-tag type-${i.type}`}>{i.type}</span>
                </td>
                <td className="url-cell">
                  <a href={i.website} target="_blank" rel="noreferrer noopener">
                    {i.website.replace(/^https?:\/\//, '')}
                  </a>
                </td>
                <td>{i.planCount ?? 0}</td>
                <td>
                  <button className={`toggle${i.active ? ' on' : ''}`} onClick={() => toggle(i)}>
                    <span className="knob" />
                  </button>
                </td>
                <td>
                  <button className="link-danger" onClick={() => remove(i)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={6} className="muted">
                  No insurers.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function JobHistory({ jobs }: { jobs: CrawlJob[] }) {
  const [open, setOpen] = useState<number | null>(null);
  if (jobs.length === 0) return null;
  return (
    <div className="card card-pad">
      <h3>Crawl job history</h3>
      <div className="job-list">
        {jobs.map((j) => (
          <div className="job-item" key={j.id}>
            <div className="job-row" onClick={() => setOpen(open === j.id ? null : j.id)}>
              <span className={`job-pill job-${j.status}`}>{j.status}</span>
              <span className="job-meta">
                #{j.id} · {j.trigger} · {fmt(j.startedAt)}
              </span>
              <span className="job-nums">
                {j.insurersCrawled}/{j.insurersTotal} sites · {j.plansFound} plans
              </span>
              <span className="job-expand">{open === j.id ? '▲' : '▼'}</span>
            </div>
            {open === j.id && (
              <pre className="job-log">{j.log.join('\n') || 'No log.'}</pre>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
