import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ExternalLink, CheckSquare, AlertTriangle } from 'lucide-react';
import { useClientPortal } from '../../store/clientPortalStore';
import { useAuthRole } from '../../store/authRoleStore';
import { approveVideoAsClient, requestRevisionAsClient } from '../../services/clientPortalService';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { TextArea } from '../../components/ui/FormField';
import { useToast } from '../../components/ui/Toast';

export function PortalApprovalsPage() {
  const { videos, loading, error } = useClientPortal();
  const { firebaseUser } = useAuthRole();
  const { pushToast } = useToast();

  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  if (loading) {
    return <p className="py-12 text-center text-[13.5px] text-[var(--text-muted)]">Loading approvals queue...</p>;
  }
  if (error) {
    return (
      <div role="alert" className="rounded-[9px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] p-4 text-[13px] text-[var(--status-danger-text)]">
        {error}
      </div>
    );
  }

  const pending = videos.filter((v) => v.status === 'awaiting_approval');

  const handleApprove = async (videoId: string) => {
    const video = pending.find((v) => v.id === videoId);
    if (!video || !firebaseUser) return;
    setBusyId(videoId);
    try {
      await approveVideoAsClient({ video, userEmail: firebaseUser.email || firebaseUser.uid });
      pushToast(`Approved "${video.title}".`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to approve video.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRequestRevision = async (videoId: string) => {
    const video = pending.find((v) => v.id === videoId);
    const text = (feedbackMap[videoId] || '').trim();
    if (!video || !firebaseUser) return;
    if (!text) {
      pushToast('Please enter feedback before requesting a revision.', 'error');
      return;
    }
    setBusyId(videoId);
    try {
      await requestRevisionAsClient({
        video,
        userUid: firebaseUser.uid,
        userEmail: firebaseUser.email || firebaseUser.uid,
        summary: text,
      });
      setFeedbackMap((prev) => ({ ...prev, [videoId]: '' }));
      pushToast(`Revision requested for "${video.title}".`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to request revision.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <p className="text-[13px] text-[var(--text-muted)]">
        Review completed edits below. Each video includes up to 2 reasonable revisions.
      </p>

      {pending.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="All caught up!"
          description="No videos are waiting for your approval right now."
        />
      ) : (
        <div className="space-y-4">
          {pending.map((video) => {
            const limitUsed = video.revisionCount >= video.maxRevisions;
            return (
              <section key={video.id} className="card-surface p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Link to={`/portal/videos/${video.id}`} className="text-[16px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)] hover:underline">
                      {video.title}
                    </Link>
                    {video.description && <p className="mt-1 text-[13px] text-[var(--text-secondary)]">{video.description}</p>}
                  </div>
                  <Badge tone={limitUsed ? 'warning' : 'info'}>
                    Rev {video.revisionCount}/{video.maxRevisions} used
                  </Badge>
                </div>

                {video.finalVideoUrl && (
                  <a
                    href={video.finalVideoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/50 px-3.5 py-2 text-[13px] font-medium text-[var(--accent-primary)] hover:underline"
                  >
                    Preview Final Edited Video
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}

                {limitUsed && (
                  <div className="flex items-start gap-2 rounded-[8px] border border-[#d97706]/35 bg-[var(--status-warning-bg)] p-3 text-[12px] text-[var(--status-warning-text)]">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Included revision allowance used. Additional revisions require admin review — no automatic charge is added.</span>
                  </div>
                )}

                <TextArea
                  aria-label={`Revision feedback for ${video.title}`}
                  value={feedbackMap[video.id] ?? ''}
                  onChange={(e) => setFeedbackMap((prev) => ({ ...prev, [video.id]: e.target.value }))}
                  placeholder="Optional feedback or timestamps for changes..."
                />

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={busyId === video.id}
                    onClick={() => void handleRequestRevision(video.id)}
                  >
                    Request Revision
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    loading={busyId === video.id}
                    onClick={() => void handleApprove(video.id)}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Approve Video
                  </Button>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
