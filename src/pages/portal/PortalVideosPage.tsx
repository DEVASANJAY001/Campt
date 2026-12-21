import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Film, ExternalLink, UploadCloud } from 'lucide-react';
import { useClientPortal } from '../../store/clientPortalStore';
import { CLIENT_TIMELINE_STEPS, getTimelineStepIndex } from '../../lib/portalRules';
import { formatDateIN } from '../../lib/dates';
import { VIDEO_STATUS_META, type VideoStatus } from '../../types/domain';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { cn } from '../../lib/cn';

const ORDERED_STATUSES = (Object.keys(VIDEO_STATUS_META) as VideoStatus[]).sort(
  (a, b) => VIDEO_STATUS_META[a].order - VIDEO_STATUS_META[b].order,
);

export function PortalVideosPage() {
  const { videos, loading, error } = useClientPortal();
  const [statusFilter, setStatusFilter] = useState<'all' | VideoStatus>('all');
  const [monthFilter, setMonthFilter] = useState('');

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
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-[var(--text-muted)]">
          {filtered.length} {filtered.length === 1 ? 'video' : 'videos'}
        </p>
        <Link to="/portal/submit">
          <Button variant="primary" size="sm">
            <UploadCloud className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Submit Footage
          </Button>
        </Link>
      </div>

      {/* Sleek Horizontally Scrollable Status Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={cn(
            'shrink-0 h-8 rounded-full border px-3.5 text-[12.5px] font-medium transition-colors',
            statusFilter === 'all'
              ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
              : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]',
          )}
        >
          All
        </button>
        {ORDERED_STATUSES.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={cn(
              'shrink-0 h-8 rounded-full border px-3.5 text-[12.5px] font-medium transition-colors whitespace-nowrap',
              statusFilter === st
                ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]',
            )}
          >
            {VIDEO_STATUS_META[st].shortLabel}
          </button>
        ))}
        {monthFilter && (
          <button
            type="button"
            onClick={() => setMonthFilter('')}
            className="shrink-0 text-[12px] font-medium text-[var(--accent-primary)] hover:underline px-1.5"
          >
            Clear month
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((v) => {
            const meta = VIDEO_STATUS_META[v.status];
            const stepIdx = getTimelineStepIndex(v.status);
            return (
              <article key={v.id} className="card-surface p-4 flex flex-col gap-3">
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/portal/videos/${v.id}`}
                      className="text-[15px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)] hover:underline leading-snug"
                    >
                      {v.title}
                    </Link>
                    <Badge tone={meta.tone}>{meta.shortLabel}</Badge>
                  </div>
                  <p className="text-[12px] text-[var(--text-muted)] tabular-nums">
                    Due {formatDateIN(v.deadline)}
                  </p>
                </div>

                {/* Sleek 7-Step Square Progress Track */}
                <div
                  className="flex items-center gap-1"
                  aria-label={`Progress: step ${stepIdx + 1} of ${CLIENT_TIMELINE_STEPS.length}`}
                >
                  {CLIENT_TIMELINE_STEPS.map((s, idx) => {
                    const done = idx < stepIdx || v.status === 'published';
                    const active = idx === stepIdx && v.status !== 'published';
                    return (
                      <div key={s.status} className="flex items-center flex-1 last:flex-none">
                        <span
                          className={cn(
                            'h-2.5 w-2.5 shrink-0 rounded-[2px]',
                            done
                              ? 'bg-[var(--text-primary)]'
                              : active
                                ? 'border-[1.5px] border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                                : 'border border-[var(--border-strong)] bg-transparent',
                          )}
                          title={s.label}
                        />
                        {idx < CLIENT_TIMELINE_STEPS.length - 1 && (
                          <span
                            className={cn(
                              'mx-1 h-px flex-1',
                              done ? 'bg-[var(--text-primary)]/50' : 'border-t border-dotted border-[var(--border-strong)]',
                            )}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="border-t border-[var(--border-default)] pt-2.5 flex items-center justify-between gap-2 text-[12px]">
                  <span className="tabular-nums text-[var(--text-muted)]">
                    Rev {v.revisionCount}/{v.maxRevisions}
                  </span>
                  <div className="flex items-center gap-3">
                    {v.youtubeUrl && (
                      <a href={v.youtubeUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--accent-primary)] font-medium">
                        YouTube <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                    <Link
                      to={`/portal/videos/${v.id}`}
                      className="inline-flex items-center gap-0.5 font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                    >
                      {v.status === 'awaiting_approval' ? 'Review cut' : '7-step progress'}
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
