import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, AlertTriangle, Film } from 'lucide-react';
import { VectorFilmCut, VectorApproveCheck } from '../../components/brand/StudioIcons';
import { ProductionProgressStepper } from '../../components/videos/ProductionProgressStepper';
import { useClientPortal } from '../../store/clientPortalStore';
import { useAuthRole } from '../../store/authRoleStore';
import { approveVideoAsClient, requestRevisionAsClient } from '../../services/clientPortalService';
import { formatDateIN } from '../../lib/dates';
import { VIDEO_STATUS_META } from '../../types/domain';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { FieldWrapper, TextArea } from '../../components/ui/FormField';
import { PageSkeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../components/ui/Toast';

export function PortalVideoDetailPage() {
  const { videoId } = useParams<{ videoId: string }>();
  const { videos, revisions, loading, error } = useClientPortal();
  const { firebaseUser } = useAuthRole();
  const { pushToast } = useToast();

  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading) {
    return <PageSkeleton />;
  }
  if (error) {
    return (
      <div role="alert" className="rounded-[12px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] p-4 text-[13px] text-[var(--status-danger-text)]">
        {error}
      </div>
    );
  }

  const video = videos.find((v) => v.id === videoId);
  const videoRevs = revisions
    .filter((r) => r.videoId === videoId)
    .sort((a, b) => b.revisionNumber - a.revisionNumber);

  if (!video) {
    return (
      <div className="space-y-4">
        <Link to="/portal/videos" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--accent-primary)] hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to My Videos
        </Link>
        <EmptyState icon={Film} title="Video not found" description="This video is unavailable or belongs to another channel." />
      </div>
    );
  }

  const canReview = video.status === 'awaiting_approval';
  const includedUsed = video.revisionCount >= video.maxRevisions;

  const handleApprove = async () => {
    if (!firebaseUser) return;
    setBusy(true);
    try {
      await approveVideoAsClient({ video, userEmail: firebaseUser.email || firebaseUser.uid });
      pushToast('Video approved! Our team will schedule it for upload.');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to approve video.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRevision = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !feedback.trim()) return;
    setBusy(true);
    try {
      await requestRevisionAsClient({
        video,
        userUid: firebaseUser.uid,
        userEmail: firebaseUser.email || firebaseUser.uid,
        summary: feedback,
      });
      setFeedback('');
      pushToast('Revision request sent to the editing team.');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to submit revision request.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <Link to="/portal/videos" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--accent-primary)] hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to My Videos
      </Link>

      {/* Warm Hero Header */}
      <section className="card-warm p-5 space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="flex items-start gap-3 min-w-0">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent-primary)]">
              <VectorFilmCut className="h-4.5 w-4.5" />
            </span>
            <h2 className="font-display text-[20px] sm:text-[23px] font-semibold tracking-[-0.015em] text-[var(--text-primary)] leading-snug">
              {video.title}
            </h2>
          </div>
          <Badge tone={VIDEO_STATUS_META[video.status].tone}>{VIDEO_STATUS_META[video.status].label}</Badge>
        </div>
        {video.description && <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">{video.description}</p>}
        <p className="text-[12.5px] text-[var(--text-muted)] tabular-nums">
          Sent {formatDateIN(video.receivedDate)} · Due {formatDateIN(video.deadline)} · Revisions {video.revisionCount}/{video.maxRevisions}
        </p>
      </section>

      {/* 7-Step Production Progress Stepper */}
      <ProductionProgressStepper
        status={video.status}
        scheduledPublishDate={video.scheduledPublishDate}
        publishedDate={video.publishedDate}
      />

      {/* Links */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
        {video.finalVideoUrl ? (
          <a
            href={video.finalVideoUrl}
            target="_blank"
            rel="noreferrer"
            className="card-surface card-interactive flex items-center justify-between gap-3 p-4 bg-[var(--bg-warm-tint)]/45"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                <VectorFilmCut className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">Final Cut</p>
                <p className="font-semibold text-[var(--text-primary)] truncate">Watch / Download Cut</p>
              </div>
            </div>
            <ExternalLink className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
          </a>
        ) : (
          <div className="card-surface p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">Final Cut</p>
            <p className="mt-1 text-[var(--text-muted)]">Not ready yet</p>
          </div>
        )}

        {video.youtubeUrl ? (
          <a
            href={video.youtubeUrl}
            target="_blank"
            rel="noreferrer"
            className="card-surface card-interactive flex items-center justify-between gap-3 p-4 bg-[var(--bg-warm-tint)]/45"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--status-success-bg)] text-[var(--status-success-text)]">
                <VectorApproveCheck className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">YouTube</p>
                <p className="font-semibold text-[var(--text-primary)] truncate">Open on YouTube</p>
              </div>
            </div>
            <ExternalLink className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
          </a>
        ) : (
          <div className="card-surface p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">YouTube</p>
            <p className="mt-1 text-[var(--text-muted)]">Not published yet</p>
          </div>
        )}
      </section>

      {/* Review & Approval Action Box */}
      {canReview && (
        <section className="card-surface overflow-hidden border-[var(--accent-primary)]/40">
          <div className="border-b border-[var(--border-default)] bg-[var(--bg-warm-tint)]/75 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                <VectorApproveCheck className="h-4.5 w-4.5" />
              </span>
              <div>
                <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">Ready for Your Approval</h3>
                <p className="text-[12.5px] text-[var(--text-muted)] tabular-nums">
                  Revisions used: <strong className="text-[var(--text-primary)]">{video.revisionCount}</strong> of {video.maxRevisions} included
                </p>
              </div>
            </div>
            <Button variant="primary" size="sm" loading={busy} onClick={() => void handleApprove()}>
              <VectorApproveCheck className="h-4 w-4" />
              Approve Video
            </Button>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            {includedUsed && (
              <div className="flex items-start gap-2 rounded-[10px] border border-[#d97706]/35 bg-[var(--status-warning-bg)] p-3 text-[12.5px] text-[var(--status-warning-text)]">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  All {video.maxRevisions} included revisions used. Extra requests are reviewed by our studio before any optional charge.
                </span>
              </div>
            )}

            <form onSubmit={handleRevision} className="space-y-3">
              <FieldWrapper id="client-feedback" label="Need changes? Request a revision" required>
                <TextArea
                  id="client-feedback"
                  required
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Share timestamps and requested changes..."
                />
              </FieldWrapper>
              <Button type="submit" variant="secondary" size="sm" loading={busy}>
                Request Revision
              </Button>
            </form>
          </div>
        </section>
      )}

      {/* Revision History */}
      {videoRevs.length > 0 && (
        <section className="card-surface p-5 space-y-3">
          <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">Revision History</h3>
          <ul className="space-y-2.5">
            {videoRevs.map((r) => (
              <li key={r.id} className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/35 p-3.5 text-[13px] space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">Revision #{r.revisionNumber}</span>
                  <Badge tone={r.status === 'resolved' ? 'success' : 'warning'}>
                    {r.status === 'resolved' ? 'Completed' : 'In Progress'}
                  </Badge>
                </div>
                <p className="text-[var(--text-secondary)] leading-relaxed">{r.summary}</p>
                {r.resolutionNotes && (
                  <p className="text-[12px] text-[var(--text-muted)]">Update: {r.resolutionNotes}</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
