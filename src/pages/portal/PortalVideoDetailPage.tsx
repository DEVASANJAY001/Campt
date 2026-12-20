import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ExternalLink, AlertTriangle, Film } from 'lucide-react';
import { useClientPortal } from '../../store/clientPortalStore';
import { useAuthRole } from '../../store/authRoleStore';
import { CLIENT_TIMELINE_STEPS, getTimelineStepIndex } from '../../lib/portalRules';
import { approveVideoAsClient, requestRevisionAsClient } from '../../services/clientPortalService';
import { formatDateIN } from '../../lib/dates';
import { VIDEO_STATUS_META } from '../../types/domain';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { FieldWrapper, TextArea } from '../../components/ui/FormField';
import { useToast } from '../../components/ui/Toast';

export function PortalVideoDetailPage() {
  const { videoId } = useParams<{ videoId: string }>();
  const { videos, revisions, loading, error } = useClientPortal();
  const { firebaseUser } = useAuthRole();
  const { pushToast } = useToast();

  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading) {
    return <p className="py-12 text-center text-[13.5px] text-[var(--text-muted)]">Loading video details...</p>;
  }
  if (error) {
    return (
      <div role="alert" className="rounded-[9px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] p-4 text-[13px] text-[var(--status-danger-text)]">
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
        <Link to="/portal/videos" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--accent-primary)] hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to My Videos
        </Link>
        <EmptyState icon={Film} title="Video not found" description="This video is unavailable or belongs to another account." />
      </div>
    );
  }

  const activeIdx = getTimelineStepIndex(video.status);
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
      <Link to="/portal/videos" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--accent-primary)] hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to My Videos
      </Link>

      <section className="card-surface p-5 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-[19px] font-semibold text-[var(--text-primary)]">{video.title}</h2>
          <Badge tone={VIDEO_STATUS_META[video.status].tone}>{VIDEO_STATUS_META[video.status].label}</Badge>
        </div>
        {video.description && <p className="text-[13.5px] text-[var(--text-secondary)]">{video.description}</p>}
        <p className="text-[12.5px] text-[var(--text-muted)] tabular-nums">
          Received {formatDateIN(video.receivedDate)} · Expected completion {formatDateIN(video.deadline)} · Revisions used: {video.revisionCount}/{video.maxRevisions}
        </p>
      </section>

      {/* Simple 7-Step Progress Timeline */}
      <section className="card-surface p-5 space-y-4">
        <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">Video Progress</h3>
        <ol className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {CLIENT_TIMELINE_STEPS.map((step, idx) => {
            const done = idx < activeIdx || video.status === 'published';
            const current = idx === activeIdx && video.status !== 'published';
            return (
              <li
                key={step.status}
                className={`rounded-[8px] border px-2.5 py-2 text-[11.5px] text-center font-medium ${
                  done
                    ? 'border-[#16a34a]/35 bg-[var(--status-success-bg)] text-[var(--status-success-text)]'
                    : current
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-subtle)]/40 text-[var(--text-muted)]'
                }`}
              >
                <span className="block text-[10.5px] opacity-80 mb-0.5">{idx + 1}</span>
                {step.label}
              </li>
            );
          })}
        </ol>
        {video.status === 'revision_requested' && (
          <p className="text-[12.5px] text-[var(--status-danger-text)]">
            Your revision request is currently being worked on by the editing team.
          </p>
        )}
      </section>

      {/* Links */}
      <section className="card-surface p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
        <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/35 p-3">
          <p className="text-[11.5px] text-[var(--text-muted)]">Final Edited Video</p>
          {video.finalVideoUrl ? (
            <a href={video.finalVideoUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)] hover:underline">
              Watch / Download Cut <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          ) : (
            <p className="mt-1 text-[var(--text-muted)]">Not ready yet</p>
          )}
        </div>
        <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/35 p-3">
          <p className="text-[11.5px] text-[var(--text-muted)]">Published YouTube Video</p>
          {video.youtubeUrl ? (
            <a href={video.youtubeUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)] hover:underline">
              Open on YouTube <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          ) : (
            <p className="mt-1 text-[var(--text-muted)]">Not published yet</p>
          )}
        </div>
      </section>

      {/* Review & Approval Action Box */}
      {canReview && (
        <section className="card-surface p-5 space-y-4 border-[var(--accent-primary)]/40">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">Ready for Your Approval</h3>
              <p className="text-[12.5px] text-[var(--text-muted)]">
                Revisions used: <strong>{video.revisionCount}</strong> of {video.maxRevisions} included.
              </p>
            </div>
            <Button variant="primary" size="sm" loading={busy} onClick={() => void handleApprove()}>
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Approve Video
            </Button>
          </div>

          {includedUsed && (
            <div className="flex items-start gap-2 rounded-[8px] border border-[#d97706]/35 bg-[var(--status-warning-bg)] p-3 text-[12.5px] text-[var(--status-warning-text)]">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                You have used your {video.maxRevisions} included revisions. Any extra revision request will be reviewed by our admin before any optional charge is discussed — you are never automatically charged.
              </span>
            </div>
          )}

          <form onSubmit={handleRevision} className="space-y-3 border-t border-[var(--border-default)] pt-3">
            <FieldWrapper id="client-feedback" label="Need changes? Request a revision" required>
              <TextArea
                id="client-feedback"
                required
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Share exact timestamps and what should be changed..."
              />
            </FieldWrapper>
            <Button type="submit" variant="secondary" size="sm" loading={busy}>
              Request Revision
            </Button>
          </form>
        </section>
      )}

      {/* Revision History */}
      {videoRevs.length > 0 && (
        <section className="card-surface p-5 space-y-3">
          <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">Revision History</h3>
          <ul className="space-y-2.5">
            {videoRevs.map((r) => (
              <li key={r.id} className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/35 p-3 text-[13px] space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">Revision #{r.revisionNumber}</span>
                  <Badge tone={r.status === 'resolved' ? 'success' : 'warning'}>
                    {r.status === 'resolved' ? 'Completed' : 'In Progress'}
                  </Badge>
                </div>
                <p className="text-[var(--text-secondary)]">{r.summary}</p>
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
