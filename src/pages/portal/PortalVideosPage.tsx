import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Film, ExternalLink, CalendarClock } from 'lucide-react';
import { VectorFilmCut, VectorUploadTape, VectorApproveCheck } from '../../components/brand/StudioIcons';
import { ProductionProgressStepper } from '../../components/videos/ProductionProgressStepper';
import { useClientPortal } from '../../store/clientPortalStore';
import { formatDateIN } from '../../lib/dates';
import { VIDEO_STATUS_META, type VideoStatus } from '../../types/domain';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { CardListSkeleton } from '../../components/ui/Skeleton';
import { cn } from '../../lib/cn';

const ORDERED_STATUSES = (Object.keys(VIDEO_STATUS_META) as VideoStatus[]).sort(
  (a, b) => VIDEO_STATUS_META[a].order - VIDEO_STATUS_META[b].order,
);

export function PortalVideosPage() {
  const { videos, loading, error } = useClientPortal();
  const [statusFilter, setStatusFilter] = useState<'all' | VideoStatus>('all');
  const [monthFilter, setMonthFilter] = useState('');

  if (loading) return <CardListSkeleton rows={4} />;
  if (error) {
    return (
      <div role="alert" className="rounded-[12px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] p-4 text-[13px] text-[var(--status-danger-text)]">
        {error}
      </div>
    );
  }

  const filtered = videos.filter((v) => {
    if (statusFilter !== 'all' && v.status !== statusFilter) return false;
    if (monthFilter && !v.receivedDate.startsWith(monthFilter)) return false;
    return true;
  });

  const statusCounts = ORDERED_STATUSES.reduce<Record<string, number>>((acc, st) => {
    acc[st] = videos.filter((v) => v.status === st).length;
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[var(--text-secondary)]">
          <VectorFilmCut className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
          <span>
            <span className="font-semibold tabular-nums text-[var(--text-primary)]">{filtered.length}</span>{' '}
            {filtered.length === 1 ? 'video' : 'videos'}
          </span>
        </p>
        <Link to="/portal/submit">
          <Button variant="primary" size="sm">
            <VectorUploadTape className="h-3.5 w-3.5" />
            Submit Footage
          </Button>
        </Link>
      </div>

      {/* Warm Horizontally Scrollable Status Filter Pills */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1" role="group" aria-label="Filter videos by status">
        <button
          type="button"
          aria-pressed={statusFilter === 'all'}
          onClick={() => setStatusFilter('all')}
          className={cn(
            'shrink-0 inline-flex items-center gap-1.5 h-8 rounded-full border px-3.5 text-[12.5px] font-medium transition-colors',
            statusFilter === 'all'
              ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)] font-semibold'
              : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]',
          )}
        >
          All
          <span className="text-[11px] tabular-nums opacity-75">{videos.length}</span>
        </button>
        {ORDERED_STATUSES.map((st) => {
          const count = statusCounts[st] ?? 0;
          const active = statusFilter === st;
          return (
            <button
              key={st}
              type="button"
              aria-pressed={active}
              onClick={() => setStatusFilter(st)}
              className={cn(
                'shrink-0 inline-flex items-center gap-1.5 h-8 rounded-full border px-3.5 text-[12.5px] font-medium transition-colors whitespace-nowrap',
                active
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)] font-semibold'
                  : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]',
              )}
            >
              <span>{VIDEO_STATUS_META[st].shortLabel}</span>
              {count > 0 && (
                <span className="text-[11px] tabular-nums opacity-75">{count}</span>
              )}
            </button>
          );
        })}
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
          title={statusFilter === 'all' ? 'No videos yet' : `No ${VIDEO_STATUS_META[statusFilter].shortLabel.toLowerCase()} videos`}
          description={
            statusFilter === 'all'
              ? 'Submit raw footage to start your first edit.'
              : 'No videos match this filter.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((v) => {
            const meta = VIDEO_STATUS_META[v.status];
            const isAwaiting = v.status === 'awaiting_approval';

            return (
              <article
                key={v.id}
                className={cn(
                  'card-surface card-interactive p-4 sm:p-5 flex flex-col gap-3.5',
                  isAwaiting && 'border-[var(--accent-primary)]/35 bg-[var(--bg-warm-tint)]/35',
                )}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2.5">
                    <Link
                      to={`/portal/videos/${v.id}`}
                      className="text-[15.5px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)] hover:underline leading-snug"
                    >
                      {v.title}
                    </Link>
                    <Badge tone={meta.tone}>{meta.shortLabel}</Badge>
                  </div>
                  <p className="inline-flex items-center gap-1.5 text-[12px] text-[var(--text-muted)] tabular-nums">
                    <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Due {formatDateIN(v.deadline)}
                    {v.receivedDate && <span className="opacity-75">· Sent {formatDateIN(v.receivedDate)}</span>}
                  </p>
                </div>

                {/* Connected 7-Step Progress Line */}
                <ProductionProgressStepper
                  status={v.status}
                  scheduledPublishDate={v.scheduledPublishDate}
                  publishedDate={v.publishedDate}
                  compact
                />

                <div className="border-t border-[var(--border-default)] pt-3 flex items-center justify-between gap-2 text-[12px]">
                  <span className="tabular-nums text-[var(--text-muted)]">
                    Revisions: <span className="font-medium text-[var(--text-secondary)]">{v.revisionCount}/{v.maxRevisions}</span>
                  </span>
                  <div className="flex items-center gap-3">
                    {v.youtubeUrl && (
                      <a
                        href={v.youtubeUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--accent-primary)] font-medium"
                      >
                        YouTube <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                    <Link
                      to={`/portal/videos/${v.id}`}
                      className={cn(
                        'inline-flex items-center gap-1 font-semibold',
                        isAwaiting
                          ? 'text-[var(--accent-primary)] hover:underline'
                          : 'text-[var(--text-primary)] hover:text-[var(--accent-primary)]',
                      )}
                    >
                      {isAwaiting && <VectorApproveCheck className="h-3.5 w-3.5 shrink-0" />}
                      {isAwaiting ? 'Review cut' : 'View timeline'}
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
