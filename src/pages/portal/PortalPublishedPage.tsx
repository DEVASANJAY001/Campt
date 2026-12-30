import { Link } from 'react-router-dom';
import { ExternalLink, Youtube, Calendar } from 'lucide-react';
import { VectorFilmCut, VectorApproveCheck } from '../../components/brand/StudioIcons';
import { useClientPortal } from '../../store/clientPortalStore';
import { formatDateIN } from '../../lib/dates';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { CardListSkeleton } from '../../components/ui/Skeleton';

export function PortalPublishedPage() {
  const { videos, loading, error } = useClientPortal();

  if (loading) {
    return <CardListSkeleton rows={4} />;
  }
  if (error) {
    return (
      <div role="alert" className="rounded-[12px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] p-4 text-[13px] text-[var(--status-danger-text)]">
        {error}
      </div>
    );
  }

  const published = videos
    .filter((v) => v.status === 'published')
    .sort((a, b) => (b.publishedDate || b.updatedAt).localeCompare(a.publishedDate || a.updatedAt));

  if (published.length === 0) {
    return (
      <EmptyState
        icon={Youtube}
        title="No published videos yet"
        description="Approved edits published to your YouTube channel will appear here."
      />
    );
  }

  return (
    <div className="space-y-4">
      <p className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[var(--text-secondary)] px-0.5">
        <VectorFilmCut className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
        <span>
          <span className="font-semibold tabular-nums text-[var(--text-primary)]">{published.length}</span>{' '}
          published {published.length === 1 ? 'video' : 'videos'}
        </span>
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {published.map((v) => (
          <article key={v.id} className="card-surface card-interactive overflow-hidden flex flex-col">
            <div className="aspect-video bg-[var(--bg-warm-tint)] relative overflow-hidden flex items-center justify-center border-b border-[var(--border-default)]">
              {v.thumbnailUrl ? (
                <img src={v.thumbnailUrl} alt={v.youtubeTitle || v.title} className="h-full w-full object-cover" loading="lazy" />
              ) : (
                <VectorFilmCut className="h-10 w-10 text-[var(--accent-primary)]/45" />
              )}
              <div className="absolute top-2.5 right-2.5">
                <Badge tone="success">
                  <span className="inline-flex items-center gap-1">
                    <VectorApproveCheck className="h-3 w-3" />
                    Published
                  </span>
                </Badge>
              </div>
            </div>

            <div className="p-4 flex-1 flex flex-col gap-3">
              <div className="min-w-0">
                <Link
                  to={`/portal/videos/${v.id}`}
                  className="text-[15px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)] hover:underline line-clamp-2 leading-snug"
                >
                  {v.youtubeTitle || v.title}
                </Link>
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-[12px] text-[var(--text-muted)] tabular-nums">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  Published {formatDateIN(v.publishedDate || v.updatedAt)}
                </p>
              </div>

              <div className="mt-auto flex items-center gap-2 pt-3 border-t border-[var(--border-default)]">
                {v.youtubeUrl ? (
                  <a href={v.youtubeUrl} target="_blank" rel="noreferrer" className="flex-1">
                    <Button variant="primary" size="sm" className="w-full">
                      Watch on YouTube
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </a>
                ) : (
                  <Link to={`/portal/videos/${v.id}`} className="flex-1">
                    <Button variant="secondary" size="sm" className="w-full">View Details</Button>
                  </Link>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
