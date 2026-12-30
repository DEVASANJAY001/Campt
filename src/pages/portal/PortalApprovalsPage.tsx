import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  ExternalLink,
  CheckSquare,
  AlertTriangle,
  RotateCcw,
  MessageSquare,
} from 'lucide-react';
import { VectorFilmCut, VectorApproveCheck } from '../../components/brand/StudioIcons';
import { ProductionProgressStepper } from '../../components/videos/ProductionProgressStepper';
import { useClientPortal } from '../../store/clientPortalStore';
import { useAuthRole } from '../../store/authRoleStore';
import { formatDateIN } from '../../lib/dates';
import { approveVideoAsClient, requestRevisionAsClient } from '../../services/clientPortalService';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { TextArea } from '../../components/ui/FormField';
import { CardListSkeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../components/ui/Toast';
import { cn } from '../../lib/cn';

export function PortalApprovalsPage() {
  const { videos, loading, error } = useClientPortal();
  const { firebaseUser } = useAuthRole();
  const { pushToast } = useToast();

  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  if (loading) {
    return <CardListSkeleton rows={2} />;
  }
  if (error) {
    return (
      <div role="alert" className="rounded-[12px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] p-4 text-[13px] text-[var(--status-danger-text)]">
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
    <div className="space-y-5 max-w-2xl">
      {pending.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="All caught up!"
          description="No cuts waiting for your review right now."
        />
      ) : (
        <>
          <p className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[var(--text-secondary)]">
            <VectorApproveCheck className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
            <span>
              <span className="font-semibold tabular-nums text-[var(--text-primary)]">{pending.length}</span>{' '}
              {pending.length === 1 ? 'cut' : 'cuts'} ready for review
            </span>
          </p>

          <div className="space-y-6">
            {pending.map((video) => {
              const limitUsed = video.revisionCount >= video.maxRevisions;
              const revPct = video.maxRevisions > 0 ? Math.min(100, Math.round((video.revisionCount / video.maxRevisions) * 100)) : 0;
              return (
                <section key={video.id} className="card-surface overflow-hidden">
                  {/* Warm Review Header + 7-step track */}
                  <div className="border-b border-[var(--border-default)] bg-[var(--bg-warm-tint)]/75 p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                      <Badge tone="warning">Awaiting your approval</Badge>
                      <span className="tabular-nums text-[var(--text-muted)]">Due {formatDateIN(video.deadline)}</span>
                    </div>
                    <Link
                      to={`/portal/videos/${video.id}`}
                      className="block font-display text-[20px] sm:text-[22px] font-semibold tracking-[-0.015em] text-[var(--text-primary)] hover:text-[var(--accent-primary)] leading-snug"
                    >
                      {video.title}
                    </Link>
                    <ProductionProgressStepper status={video.status} compact />
                  </div>

                  <div className="p-4 sm:p-5 space-y-4">
                    {/* Preview Link Card */}
                    {video.finalVideoUrl && (
                      <a
                        href={video.finalVideoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="card-interactive flex items-center justify-between gap-3 rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-warm-tint)]/45 px-4 py-3.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                            <VectorFilmCut className="h-5 w-5" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                              Final Cut Preview
                            </p>
                            <p className="text-[14px] font-semibold text-[var(--text-primary)] truncate">
                              Watch preview in new tab
                            </p>
                          </div>
                        </div>
                        <ExternalLink className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
                      </a>
                    )}

                    {/* Revision Allowance Meter */}
                    <div className="rounded-[11px] border border-[var(--border-default)] bg-[var(--bg-canvas)]/70 p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[13px]">
                        <span className="font-semibold text-[var(--text-primary)]">Revision allowance</span>
                        <span className="text-[12px] font-medium tabular-nums text-[var(--text-secondary)]">
                          {video.revisionCount} of {video.maxRevisions} used
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <div
                          className={cn(
                            'h-full rounded-full transition-all duration-300 ease-out',
                            limitUsed ? 'bg-[#d97706]' : 'bg-[var(--accent-secondary)]',
                          )}
                          style={{ width: `${revPct}%` }}
                        />
                      </div>
                      {limitUsed ? (
                        <p className="flex items-start gap-1.5 text-[12px] text-[var(--status-warning-text)]">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                          Included revisions used — extra requests require admin review.
                        </p>
                      ) : (
                        <p className="text-[12px] text-[var(--text-muted)]">
                          {video.maxRevisions - video.revisionCount} included{' '}
                          {video.maxRevisions - video.revisionCount === 1 ? 'revision' : 'revisions'} left.
                        </p>
                      )}
                    </div>

                    {/* Notes for Editor */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor={`rev-fb-${video.id}`}
                        className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-secondary)]"
                      >
                        <MessageSquare className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                        Revision notes (only if requesting edits)
                      </label>
                      <TextArea
                        id={`rev-fb-${video.id}`}
                        value={feedbackMap[video.id] ?? ''}
                        onChange={(e) => setFeedbackMap((prev) => ({ ...prev, [video.id]: e.target.value }))}
                        placeholder="e.g. 01:24 trim pause, brighten B-roll at 03:10"
                      />
                    </div>

                    {/* Actions */}
                    <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                      <Button
                        variant="primary"
                        className="w-full sm:flex-1 h-11 justify-center text-[14px]"
                        loading={busyId === video.id}
                        onClick={() => void handleApprove(video.id)}
                      >
                        <Check className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                        Approve Video
                      </Button>
                      <Button
                        variant="secondary"
                        className="w-full sm:flex-1 h-11 justify-center text-[14px]"
                        loading={busyId === video.id}
                        onClick={() => void handleRequestRevision(video.id)}
                      >
                        <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        Request Revision
                      </Button>
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
