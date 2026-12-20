import { Link } from 'react-router-dom';
import { ExternalLink, Youtube, Calendar } from 'lucide-react';
import { useClientPortal } from '../../store/clientPortalStore';
import { formatDateIN } from '../../lib/dates';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';

export function PortalPublishedPage() {
  const { videos, loading, error } = useClientPortal();

  if (loading) {
    return <p className="py-12 text-center text-[13.5px] text-[var(--text-muted)]">Loading published videos...</p>;
  }
  if (error) {
    return (
      <div role="alert" className="rounded-[9px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] p-4 text-[13px] text-[var(--status-danger-text)]">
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
        description="Once our team publishes your approved videos on YouTube, they will appear here with direct links."
      />
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-[13px] text-[var(--text-muted)]">
        {published.length} published {published.length === 1 ? 'video' : 'videos'} on your channel.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {published.map((v) => (
          <article key={v.id} className="card-surface overflow-hidden flex flex-col">
            <div className="aspect-video bg-[var(--bg-subtle)] relative overflow-hidden flex items-center justify-center">
              {v.thumbnailUrl ? (
                <img src={v.thumbnailUrl} alt={v.youtubeTitle || v.title} className="h-full w-full object-cover" loading="lazy" />
              ) : (
                <Youtube className="h-10 w-10 text-[var(--text-muted)]/60" aria-hidden="true" />
              )}
              <div className="absolute top-2.5 right-2.5">
                <Badge tone="success">Published</Badge>
              </div>
            </div>

            <div className="p-4 flex-1 flex flex-col gap-3">
              <div className="min-w-0">
                <Link
                  to={`/portal/videos/${v.id}`}
                  className="text-[14.5px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)] hover:underline line-clamp-2"
                >
                  {v.youtubeTitle || v.title}
                </Link>
                <p className="mt-1 inline-flex items-center gap-1.5 text-[12px] text-[var(--text-muted)] tabular-nums">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  Published {formatDateIN(v.publishedDate || v.updatedAt)}
                </p>
              </div>

              <div className="mt-auto flex items-center gap-2 pt-2 border-t border-[var(--border-default)]">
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
