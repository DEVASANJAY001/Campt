import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Film, ExternalLink, UploadCloud } from 'lucide-react';
import { useClientPortal } from '../../store/clientPortalStore';
import { formatDateIN } from '../../lib/dates';
import { VIDEO_STATUS_META, type VideoStatus } from '../../types/domain';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';

export function PortalVideosPage() {
  const { videos, loading, error } = useClientPortal();
  const [statusFilter, setStatusFilter] = useState<'all' | VideoStatus>('all');
  const [monthFilter, setMonthFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  if (loading) return <p className="py-12 text-center text-[13.5px] text-[var(--text-muted)]">Loading your videos...</p>;
  if (error) {
    return (
      <div role="alert" className="rounded-[9px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] p-4 text-[13px] text-[var(--status-danger-text)]">
        {error}
      </div>
    );
  }

  const filtered = videos.filter((v) => {
    if (statusFilter !== 'all' && v.status !== statusFilter) return false;
    if (monthFilter && !v.receivedDate.startsWith(monthFilter)) return false;
    if (dateFilter && v.receivedDate !== dateFilter) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-[13px] text-[var(--text-muted)]">Track progress on every video submitted for your channel.</p>
        <Link to="/portal/submit">
          <Button variant="primary" size="sm">
            <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
            Submit Footage
          </Button>
        </Link>
      </div>

      <div className="card-surface p-3.5 flex flex-wrap items-center gap-2.5">
        <select
          aria-label="Filter by video status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | VideoStatus)}
          className="h-9 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12.5px]"
        >
          <option value="all">All Statuses</option>
          {(Object.keys(VIDEO_STATUS_META) as VideoStatus[])
            .sort((a, b) => VIDEO_STATUS_META[a].order - VIDEO_STATUS_META[b].order)
            .map((st) => (
              <option key={st} value={st}>{VIDEO_STATUS_META[st].label}</option>
            ))}
        </select>
        <input
          type="month"
          aria-label="Filter by month"
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          className="h-9 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12.5px]"
        />
        <input
          type="date"
          aria-label="Filter by date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="h-9 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12.5px]"
        />
        {(statusFilter !== 'all' || monthFilter || dateFilter) && (
          <button
            type="button"
            onClick={() => { setStatusFilter('all'); setMonthFilter(''); setDateFilter(''); }}
            className="text-[12px] font-medium text-[var(--accent-primary)] hover:underline"
          >
            Clear filters
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Film}
          title="No videos found"
          description="Submit raw footage to start a new video edit for your channel."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((v) => {
            const meta = VIDEO_STATUS_META[v.status];
            return (
              <div key={v.id} className="card-surface p-4 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/portal/videos/${v.id}`}
                      className="text-[14.5px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)] hover:underline leading-snug"
                    >
                      {v.title}
                    </Link>
                    <Badge tone={meta.tone}>{meta.shortLabel}</Badge>
                  </div>
                  {v.description && (
                    <p className="text-[12.5px] text-[var(--text-secondary)] line-clamp-2">{v.description}</p>
                  )}
                </div>

                <div className="border-t border-[var(--border-default)] pt-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--text-muted)]">
                  <span className="tabular-nums">Received {formatDateIN(v.receivedDate)} · Due {formatDateIN(v.deadline)}</span>
                  <div className="flex items-center gap-3">
                    <span className="tabular-nums">Rev {v.revisionCount}/{v.maxRevisions}</span>
                    {v.youtubeUrl ? (
                      <a href={v.youtubeUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[var(--accent-primary)] font-medium hover:underline">
                        YouTube <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ) : v.finalVideoUrl ? (
                      <a href={v.finalVideoUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[var(--accent-primary)] font-medium hover:underline">
                        Final Cut <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
