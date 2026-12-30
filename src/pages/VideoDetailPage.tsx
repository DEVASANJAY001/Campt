import { useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ExternalLink,
  Pencil,
  AlertTriangle,
  Archive,
  RotateCcw,
  Plus,
  CheckCircle2,
  History,
  Link2,
  Lock,
  type LucideIcon,
} from 'lucide-react';
import {
  VectorFilmCut,
  VectorInvoiceRupee,
  VectorScheduleCal,
} from '../components/brand/StudioIcons';
import { ProductionProgressStepper } from '../components/videos/ProductionProgressStepper';
import { useDataStore } from '../store/dataStore';
import { formatINR, rupeesToPaise } from '../lib/money';
import { formatDateIN, formatRelativeTime } from '../lib/dates';
import { getRevisionAllowanceState, resolveBillableEligibility } from '../lib/videoRules';
import {
  BILLABLE_ELIGIBILITY_META,
  VIDEO_STATUS_META,
  type RevisionRecord,
  type VideoStatus,
} from '../types/domain';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { FieldWrapper, TextArea, TextInput } from '../components/ui/FormField';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EditVideoModal } from '../components/modals/EditVideoModal';
import { EligibilityDialog } from '../components/modals/EligibilityDialog';
import { useToast } from '../components/ui/Toast';

const ORDERED_STATUSES = (Object.keys(VIDEO_STATUS_META) as VideoStatus[]).sort(
  (a, b) => VIDEO_STATUS_META[a].order - VIDEO_STATUS_META[b].order,
);

export function VideoDetailPage() {
  const { videoId } = useParams<{ videoId: string }>();
  const {
    state,
    updateVideoStatus,
    archiveVideo,
    restoreVideo,
    addRevision,
    completeRevision,
  } = useDataStore();
  const { pushToast } = useToast();

  const [editOpen, setEditOpen] = useState(false);
  const [eligOpen, setEligOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveBusy, setArchiveBusy] = useState(false);

  const [newRevOpen, setNewRevOpen] = useState(false);
  const [revSummary, setRevSummary] = useState('');
  const [revSetStatus, setRevSetStatus] = useState(true);
  const [revBusy, setRevBusy] = useState(false);

  const [completingRev, setCompletingRev] = useState<RevisionRecord | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [approveExtraCharge, setApproveExtraCharge] = useState(false);
  const [extraChargeRupees, setExtraChargeRupees] = useState('');
  const [completeBusy, setCompleteBusy] = useState(false);

  const video = state.videos.find((v) => v.id === videoId);
  const client = video ? state.clients.find((c) => c.id === video.clientId) : undefined;

  const revisions = useMemo(
    () =>
      state.revisions
        .filter((r) => r.videoId === videoId)
        .sort((a, b) => b.revisionNumber - a.revisionNumber),
    [state.revisions, videoId],
  );

  const auditLogs = useMemo(
    () =>
      (state.videoActivityLogs ?? [])
        .filter((l) => l.videoId === videoId)
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [state.videoActivityLogs, videoId],
  );

  if (!video) {
    return (
      <div className="space-y-4">
        <Link to="/videos" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--accent-primary)] hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Video Management
        </Link>
        <EmptyState
          icon={VectorFilmCut as unknown as LucideIcon}
          title="Video not found"
          description="This video record does not exist or may have been cleared."
        />
      </div>
    );
  }

  const elig = resolveBillableEligibility(video);
  const eligMeta = BILLABLE_ELIGIBILITY_META[elig];
  const allowance = getRevisionAllowanceState(video.revisionCount, video.maxRevisions);
  const isInvoiced = video.billingStatus === 'invoiced' || Boolean(video.invoicedInvoiceId);

  const handleStatusChange = async (next: VideoStatus) => {
    try {
      await updateVideoStatus(video.id, next);
      pushToast(`Status updated to ${VIDEO_STATUS_META[next].label}.`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update status.', 'error');
    }
  };

  const handleAddRevision = async (e: FormEvent) => {
    e.preventDefault();
    if (!revSummary.trim()) return;
    setRevBusy(true);
    try {
      const rec = await addRevision({
        videoId: video.id,
        summary: revSummary,
        setRevisionRequestedStatus: revSetStatus,
      });
      pushToast(`Recorded Revision #${rec.revisionNumber}.`);
      setRevSummary('');
      setNewRevOpen(false);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to record revision.', 'error');
    } finally {
      setRevBusy(false);
    }
  };

  const handleCompleteRevision = async (e: FormEvent) => {
    e.preventDefault();
    if (!completingRev) return;
    setCompleteBusy(true);
    try {
      const chargePaise =
        approveExtraCharge && extraChargeRupees.trim()
          ? rupeesToPaise(extraChargeRupees)
          : 0;
      await completeRevision({
        revisionId: completingRev.id,
        resolutionNotes,
        isBillableExtra: approveExtraCharge,
        extraChargePaise: chargePaise,
      });
      pushToast(`Revision #${completingRev.revisionNumber} marked completed.`);
      setCompletingRev(null);
      setResolutionNotes('');
      setApproveExtraCharge(false);
      setExtraChargeRupees('');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to complete revision.', 'error');
    } finally {
      setCompleteBusy(false);
    }
  };

  const handleArchiveConfirm = async () => {
    setArchiveBusy(true);
    try {
      if (video.archivedAt) {
        await restoreVideo(video.id);
        pushToast('Video restored.');
      } else {
        await archiveVideo(video.id, 'Archived from video detail workspace.');
        pushToast('Video archived. Audit history preserved.');
      }
      setArchiveOpen(false);
    } finally {
      setArchiveBusy(false);
    }
  };

  const links = [
    { label: 'Raw Footage', url: video.rawFootageUrl },
    { label: 'Reference Material', url: video.referenceUrl },
    { label: 'Final Edited Video', url: video.finalVideoUrl },
    { label: 'YouTube Published URL', url: video.youtubeUrl },
  ];

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[12.5px] text-[var(--text-muted)]">
        <Link to="/videos" className="inline-flex items-center gap-1 font-medium hover:text-[var(--text-primary)]">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Video Management
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate font-medium text-[var(--text-primary)]">{video.title}</span>
      </nav>

      {/* A. Header & Overview */}
      <section className="card-warm p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--accent-primary)]/20 bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <VectorFilmCut className="h-5 w-5" />
          </div>
          <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
              {video.title}
            </h2>
            <Badge tone={VIDEO_STATUS_META[video.status].tone}>
              {VIDEO_STATUS_META[video.status].label}
            </Badge>
            <Badge tone={isInvoiced ? 'success' : eligMeta.tone}>
              {isInvoiced ? 'Invoiced (Locked)' : eligMeta.label}
            </Badge>
            {video.archivedAt && <Badge tone="neutral">Archived</Badge>}
          </div>
          <p className="text-[13px] text-[var(--text-secondary)]">
            Client:{' '}
            {client ? (
              <Link to={`/clients/${client.id}`} className="font-medium text-[var(--accent-primary)] hover:underline">
                {client.channelName} ({client.name})
              </Link>
            ) : (
              'Unknown'
            )}{' '}
            · Video ID: <span className="font-mono text-[11.5px] text-[var(--text-muted)]">{video.id}</span>
          </p>
          {video.description && (
            <p className="text-[13px] text-[var(--text-secondary)] max-w-2xl leading-relaxed">
              {video.description}
            </p>
          )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Update production status"
            value={video.status}
            onChange={(e) => void handleStatusChange(e.target.value as VideoStatus)}
            className="h-9 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
          >
            {ORDERED_STATUSES.map((st) => (
              <option key={st} value={st}>
                {VIDEO_STATUS_META[st].label}
              </option>
            ))}
          </select>
          <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setArchiveOpen(true)}>
            {video.archivedAt ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Restore
              </>
            ) : (
              <>
                <Archive className="h-3.5 w-3.5" aria-hidden="true" /> Archive
              </>
            )}
          </Button>
        </div>
      </section>

      {/* Interactive 7-Step Production Progress */}
      <ProductionProgressStepper
        status={video.status}
        scheduledPublishDate={video.scheduledPublishDate}
        publishedDate={video.publishedDate}
        onSelectStep={(next) => void handleStatusChange(next)}
      />

      {/* Main 2-column Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 space-y-5">
          {/* B. Video Links */}
          <section className="card-surface p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
              <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">Video Links &amp; Assets</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {links.map((item) => (
                <div
                  key={item.label}
                  className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/40 px-3.5 py-2.5 text-[13px]"
                >
                  <p className="text-[11.5px] font-medium text-[var(--text-muted)]">{item.label}</p>
                  {item.url ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 font-medium text-[var(--accent-primary)] hover:underline break-all"
                    >
                      Open Link
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  ) : (
                    <p className="mt-1 text-[var(--text-muted)]">Not attached</p>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* D. Revision History */}
          <section className="card-surface p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                  Revision History ({video.revisionCount} / {video.maxRevisions} included)
                </h3>
                <p className="text-[12px] text-[var(--text-muted)]">
                  Revisions beyond 2 require explicit admin approval.
                </p>
              </div>
              <Button variant="primary" size="sm" onClick={() => setNewRevOpen(true)}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Request Revision
              </Button>
            </div>

            {allowance.allowanceExhausted && (
              <div className="flex items-start gap-2.5 rounded-[8px] border border-[#d97706]/35 bg-[var(--status-warning-bg)] px-3.5 py-2.5 text-[12.5px] text-[var(--status-warning-text)]">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Included revision allowance ({video.maxRevisions}/2) has been used. Any further revisions should be explicitly reviewed before approving a custom charge.
                </span>
              </div>
            )}

            {revisions.length === 0 ? (
              <p className="py-4 text-center text-[13px] text-[var(--text-muted)] border border-dashed border-[var(--border-default)] rounded-[8px]">
                No revision requests recorded yet.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {revisions.map((rev) => (
                  <li
                    key={rev.id}
                    className="rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/35 p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-semibold text-[var(--text-primary)] tabular-nums">
                          Revision #{rev.revisionNumber}
                        </span>
                        <Badge tone={rev.status === 'resolved' ? 'success' : 'warning'}>
                          {rev.status === 'resolved' ? 'Completed' : 'Pending'}
                        </Badge>
                        {rev.revisionNumber > video.maxRevisions && (
                          <Badge tone="danger" dot={false}>
                            Extra Revision
                          </Badge>
                        )}
                        {rev.isBillableExtra && rev.extraChargePaise > 0 && (
                          <Badge tone="info" dot={false}>
                            +{formatINR(rev.extraChargePaise, { compact: true })} approved
                          </Badge>
                        )}
                      </div>
                      <span className="text-[11.5px] text-[var(--text-muted)] tabular-nums">
                        {formatDateIN(rev.requestedAt)}
                      </span>
                    </div>

                    <p className="text-[13px] text-[var(--text-secondary)]">{rev.summary}</p>
                    {rev.resolutionNotes && (
                      <p className="text-[12px] text-[var(--text-muted)]">
                        <strong className="text-[var(--text-secondary)]">Resolution:</strong> {rev.resolutionNotes}
                      </p>
                    )}

                    {rev.status === 'open' && (
                      <div className="pt-1">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setCompletingRev(rev);
                            setResolutionNotes('');
                            setApproveExtraCharge(false);
                            setExtraChargeRupees('');
                          }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Mark Completed
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right Column: Editing Info, Billing Info, Audit Log */}
        <div className="xl:col-span-5 space-y-5">
          {/* C. Editing Information */}
          <section className="card-surface p-5 space-y-3">
            <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">Editing Information</h3>
            <dl className="space-y-2 text-[13px]">
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Assigned Editor</dt>
                <dd className="font-medium text-[var(--text-primary)]">{video.assignedEditor}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Duration</dt>
                <dd className="font-medium tabular-nums text-[var(--text-primary)]">{video.durationMinutes} min</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Received</dt>
                <dd className="tabular-nums text-[var(--text-secondary)]">{formatDateIN(video.receivedDate)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Editing Started</dt>
                <dd className="tabular-nums text-[var(--text-secondary)]">{formatDateIN(video.editingStartedAt)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Completed</dt>
                <dd className="tabular-nums text-[var(--text-secondary)]">{formatDateIN(video.editingCompletedAt)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Deadline</dt>
                <dd className="font-medium tabular-nums text-[var(--text-primary)]">{formatDateIN(video.deadline)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Scheduled Publish</dt>
                <dd className="tabular-nums text-[var(--text-secondary)]">{formatDateIN(video.scheduledPublishDate)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Published Date</dt>
                <dd className="tabular-nums text-[var(--text-secondary)]">{formatDateIN(video.publishedDate)}</dd>
              </div>
            </dl>
            {video.internalNotes && (
              <div className="border-t border-[var(--border-default)] pt-2.5 text-[12.5px]">
                <p className="font-medium text-[var(--text-muted)] mb-0.5">Editor Notes</p>
                <p className="text-[var(--text-secondary)]">{video.internalNotes}</p>
              </div>
            )}
          </section>

          {/* E. Billing Information */}
          <section className="card-surface p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <VectorInvoiceRupee className="h-4 w-4 text-[var(--accent-primary)]" />
                <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">Billing Information</h3>
              </div>
              <Button variant="secondary" size="sm" onClick={() => setEligOpen(true)}>
                {elig === 'not_reviewed' ? 'Review Eligibility' : 'Override'}
              </Button>
            </div>
            <dl className="space-y-2 text-[13px]">
              <div className="flex justify-between items-center gap-3">
                <dt className="text-[var(--text-muted)]">Billable Eligibility</dt>
                <dd><Badge tone={eligMeta.tone}>{eligMeta.label}</Badge></dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Billing Amount</dt>
                <dd className="font-semibold tabular-nums text-[var(--text-primary)]">
                  {formatINR(video.editingRatePaise)}
                </dd>
              </div>
              <div className="flex justify-between items-center gap-3">
                <dt className="text-[var(--text-muted)]">Invoice Lock</dt>
                <dd className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--text-secondary)]">
                  {isInvoiced && <Lock className="h-3.5 w-3.5 text-[var(--status-success-dot)]" aria-hidden="true" />}
                  {video.billingStatus.charAt(0).toUpperCase() + video.billingStatus.slice(1)}
                  {video.invoicedInvoiceId ? ` (${video.invoicedInvoiceId})` : ''}
                </dd>
              </div>
            </dl>
            {video.billableReason && (
              <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/40 p-3 text-[12.5px]">
                <p className="font-medium text-[var(--text-muted)] mb-0.5">Decision Reason</p>
                <p className="text-[var(--text-secondary)]">{video.billableReason}</p>
              </div>
            )}
          </section>

          {/* Publishing Schedule History */}
          {video.scheduleHistory && video.scheduleHistory.length > 0 && (
            <section className="card-surface overflow-hidden">
              <div className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)]/60 px-5 py-3.5 flex items-center gap-2">
                <VectorScheduleCal className="h-4 w-4 text-[var(--accent-primary)]" />
                <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                  Publishing Schedule History
                </h3>
              </div>
              <ul className="divide-y divide-[var(--border-default)]">
                {video.scheduleHistory.map((h) => (
                  <li key={h.id} className="px-5 py-3 text-[12.5px] space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold capitalize text-[var(--text-primary)]">
                        {h.action.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        {formatRelativeTime(h.timestamp)}
                      </span>
                    </div>
                    <p className="text-[var(--text-secondary)] tabular-nums">
                      {h.previousDate ? `${h.previousDate} ${h.previousTime || ''}` : 'Unscheduled'} →{' '}
                      <strong>{h.newDate ? `${h.newDate} ${h.newTime || ''}` : 'Unscheduled'}</strong>
                    </p>
                    {h.reason && <p className="text-[var(--text-muted)]">{h.reason}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* F. Immutable Audit History */}
          <section className="card-surface overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-default)] bg-[var(--bg-subtle)]/60 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">Activity History</h3>
              </div>
              <Badge tone="neutral" dot={false}>Read-only</Badge>
            </div>
            {auditLogs.length === 0 ? (
              <p className="px-5 py-6 text-center text-[13px] text-[var(--text-muted)]">
                No audit entries recorded yet.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border-default)] max-h-[380px] overflow-y-auto">
                {auditLogs.map((log) => (
                  <li key={log.id} className="px-5 py-3 space-y-0.5 text-[12.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)] capitalize">
                        {log.action.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)] tabular-nums whitespace-nowrap">
                        {formatRelativeTime(log.timestamp)}
                      </span>
                    </div>
                    <p className="text-[var(--text-secondary)]">
                      {log.previousValue} → <strong>{log.newValue}</strong>
                    </p>
                    {log.reason && <p className="text-[var(--text-muted)]">Reason: {log.reason}</p>}
                    <p className="text-[11px] text-[var(--text-muted)]">By {log.performedBy}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Modals */}
      <EditVideoModal open={editOpen} onClose={() => setEditOpen(false)} video={video} />
      <EligibilityDialog open={eligOpen} onClose={() => setEligOpen(false)} video={video} />

      <Modal
        open={newRevOpen}
        onClose={() => setNewRevOpen(false)}
        title="Request Revision"
        description={`Current count: ${video.revisionCount} / ${video.maxRevisions} included revisions.`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setNewRevOpen(false)} disabled={revBusy}>Cancel</Button>
            <Button variant="primary" type="submit" form="add-rev-form" loading={revBusy}>Save Revision</Button>
          </>
        }
      >
        <form id="add-rev-form" onSubmit={handleAddRevision} className="space-y-4">
          {allowance.allowanceExhausted && (
            <div className="rounded-[8px] border border-[#d97706]/35 bg-[var(--status-warning-bg)] p-3 text-[12.5px] text-[var(--status-warning-text)]">
              This will be logged as an <strong>extra revision (#{video.revisionCount + 1})</strong>. No charge is added automatically — you can approve a custom charge when marking it completed.
            </div>
          )}
          <FieldWrapper id="rev-summary" label="Revision Description" required>
            <TextArea
              id="rev-summary"
              required
              value={revSummary}
              onChange={(e) => setRevSummary(e.target.value)}
              placeholder="Describe timestamps, visual fixes, audio adjustments..."
            />
          </FieldWrapper>
          <label className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={revSetStatus}
              onChange={(e) => setRevSetStatus(e.target.checked)}
              className="h-4 w-4 rounded accent-[var(--accent-primary)]"
            />
            Move video status to “Revision Requested”
          </label>
        </form>
      </Modal>

      <Modal
        open={Boolean(completingRev)}
        onClose={() => setCompletingRev(null)}
        title={completingRev ? `Complete Revision #${completingRev.revisionNumber}` : 'Complete Revision'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCompletingRev(null)} disabled={completeBusy}>Cancel</Button>
            <Button variant="primary" type="submit" form="complete-rev-form" loading={completeBusy}>Mark Completed</Button>
          </>
        }
      >
        <form id="complete-rev-form" onSubmit={handleCompleteRevision} className="space-y-4">
          <FieldWrapper id="res-notes" label="Resolution Notes">
            <TextArea
              id="res-notes"
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              placeholder="Summarize what was updated in the final cut..."
            />
          </FieldWrapper>
          {completingRev && completingRev.revisionNumber > video.maxRevisions && (
            <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/50 p-3.5 space-y-3">
              <label className="flex items-start gap-2 text-[13px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={approveExtraCharge}
                  onChange={(e) => setApproveExtraCharge(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[var(--accent-primary)]"
                />
                <span>
                  <strong className="text-[var(--text-primary)]">Approve custom additional revision charge</strong>
                  <span className="block text-[12px] text-[var(--text-muted)]">
                    Unchecked by default so extra revisions are never auto-billed.
                  </span>
                </span>
              </label>
              {approveExtraCharge && (
                <FieldWrapper id="extra-charge" label="Approved Charge (₹)">
                  <TextInput
                    id="extra-charge"
                    type="number"
                    min="0"
                    value={extraChargeRupees}
                    onChange={(e) => setExtraChargeRupees(e.target.value)}
                    placeholder="e.g. 200"
                  />
                </FieldWrapper>
              )}
            </div>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        onConfirm={() => void handleArchiveConfirm()}
        loading={archiveBusy}
        variant={video.archivedAt ? 'primary' : 'danger'}
        title={video.archivedAt ? `Restore "${video.title}"?` : `Archive "${video.title}"?`}
        description="Revision history, billing eligibility, and audit records are always preserved."
        confirmLabel={video.archivedAt ? 'Restore Video' : 'Archive Video'}
      />
    </div>
  );
}
