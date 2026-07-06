import type { HistoryItem } from '@/lib/api';
import { FAMILY_OPTIONS } from '@/types';

function familyLabel(v: string): string {
  return FAMILY_OPTIONS.find((o) => o.value === v)?.label ?? v;
}

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const s = Math.floor((Date.now() - then) / 1000);
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export default function HistoryPanel({
  items,
  onOpen,
}: {
  items: HistoryItem[];
  onOpen: (id: number) => void;
}) {
  return (
    <aside className="card card-pad history">
      <div className="mini-label">Recent reports</div>
      {items.length === 0 ? (
        <p className="hint" style={{ marginTop: 8 }}>
          Your generated reports are saved here so you can reopen them later.
        </p>
      ) : (
        <ul className="history-list">
          {items.map((it) => (
            <li key={it.id}>
              <button className="history-item" onClick={() => onOpen(it.id)}>
                <div className="hi-top">
                  <span className="hi-name">{it.fullName || 'Report'}</span>
                  <span className="hi-time">{timeAgo(it.createdAt)}</span>
                </div>
                <div className="hi-sub">
                  {it.kind === 'review' ? '📄 Policy review' : '⭐ Recommendation'}
                  {' · '}
                  {familyLabel(it.family)}
                  {it.city ? ` · ${it.city}` : ''}
                  {it.estLakhs ? ` · ₹${it.estLakhs}L` : ''}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
