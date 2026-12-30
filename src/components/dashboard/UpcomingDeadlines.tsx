import { Link } from 'react-router-dom';
import { ArrowRight, AlertTriangle } from 'lucide-react';
import { VectorScheduleCal } from '../brand/StudioIcons';
import { Badge } from '../ui/Badge';
import { getDeadlineBadge } from '../../lib/dates';
import type { Client, Video } from '../../types/domain';
import { VIDEO_STATUS_META } from '../../types/domain';

export function UpcomingDeadlines({
  videos,
  clientMap,
}: {
  videos: Video[];
  clientMap: Map<string, Client>;
}) {
  return (
    <section className="card-surface flex flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border-default)] px-5 py-3.5">
        <div className="flex items-center gap-2">
          <VectorScheduleCal className="h-4 w-4 text-[var(--accent-primary)]" />
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">Upcoming Deadlines</h2>
        </div>
        <Link
          to="/videos"
          className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--accent-primary)] hover:underline"
        >
          View all
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {videos.length === 0 ? (
        <div className="px-5 py-8 text-center text-[13px] text-[var(--text-muted)]">
          All caught up — no active editing deadlines.
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border-default)]">
          {videos.map((video) => {
            const client = clientMap.get(video.clientId);
            const meta = VIDEO_STATUS_META[video.status];
            const dl = getDeadlineBadge(video.deadline);
            return (
              <li
                key={video.id}
                className="hover:bg-[var(--bg-warm-tint)]/45 transition-colors"
              >
                <Link
                  to={`/videos/${video.id}`}
                  className="flex items-center justify-between gap-3 px-5 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-medium text-[var(--text-primary)]">
                      {video.title}
                    </p>
                    <p className="mt-0.5 truncate text-[12px] text-[var(--text-muted)]">
                      {client?.channelName ?? 'Unknown'} · Editor: {video.assignedEditor}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <Badge tone={meta.tone} className="hidden sm:inline-flex">
                      {meta.shortLabel}
                    </Badge>
                    <span
                      className={`inline-flex items-center gap-1 text-[12px] font-medium tabular-nums whitespace-nowrap ${
                        dl.isOverdue
                          ? 'text-[var(--status-danger-text)]'
                          : dl.isSoon
                            ? 'text-[var(--status-warning-text)]'
                            : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {dl.isOverdue && <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}
                      {dl.label}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
