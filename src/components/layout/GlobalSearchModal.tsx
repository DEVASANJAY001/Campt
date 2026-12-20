import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Users, Film, FileText } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useDataStore } from '../../store/dataStore';
import { formatINR } from '../../lib/money';
import { VIDEO_STATUS_META } from '../../types/domain';

export function GlobalSearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state } = useDataStore();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const clients = state.clients
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.channelName.toLowerCase().includes(q))
      .slice(0, 4);
    const videos = state.videos
      .filter((v) => !q || v.title.toLowerCase().includes(q) || v.assignedEditor.toLowerCase().includes(q))
      .slice(0, 4);
    const invoices = state.invoices
      .filter((i) => !q || i.invoiceNumber.toLowerCase().includes(q) || i.status.toLowerCase().includes(q))
      .slice(0, 4);
    return { clients, videos, invoices };
  }, [query, state]);

  const go = (path: string) => {
    navigate(path);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Quick Search" description="Jump directly to clients, videos, or invoices.">
      <div className="space-y-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by client, channel, video title, editor, or invoice #"
            className="h-10 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-canvas)] pl-9 pr-3 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/20"
          />
        </div>

        <div className="space-y-3">
          {results.clients.length > 0 && (
            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">Clients</p>
              <div className="space-y-1">
                {results.clients.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => go(`/clients/${c.id}`)}
                    className="flex w-full items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-left text-[13px] hover:bg-[var(--bg-subtle)]"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Users className="h-4 w-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                      <span className="truncate font-medium text-[var(--text-primary)]">{c.channelName}</span>
                      <span className="truncate text-[var(--text-muted)]">· {c.name}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.videos.length > 0 && (
            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">Videos</p>
              <div className="space-y-1">
                {results.videos.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => go(`/videos/${v.id}`)}
                    className="flex w-full items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-left text-[13px] hover:bg-[var(--bg-subtle)]"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Film className="h-4 w-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                      <span className="truncate font-medium text-[var(--text-primary)]">{v.title}</span>
                    </span>
                    <span className="text-[11.5px] text-[var(--text-muted)] shrink-0">
                      {VIDEO_STATUS_META[v.status].shortLabel}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.invoices.length > 0 && (
            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">Invoices</p>
              <div className="space-y-1">
                {results.invoices.map((i) => (
                  <button
                    key={i.id}
                    type="button"
                    onClick={() => go(`/invoices/${i.id}`)}
                    className="flex w-full items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-left text-[13px] hover:bg-[var(--bg-subtle)]"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <FileText className="h-4 w-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                      <span className="font-medium text-[var(--text-primary)] tabular-nums">{i.invoiceNumber}</span>
                    </span>
                    <span className="text-[12.5px] font-medium tabular-nums text-[var(--text-secondary)]">
                      {formatINR(i.grandTotalPaise, { compact: true })}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.clients.length === 0 && results.videos.length === 0 && results.invoices.length === 0 && (
            <p className="py-6 text-center text-[13px] text-[var(--text-muted)]">No matching records found.</p>
          )}
        </div>
      </div>
    </Modal>
  );
}
