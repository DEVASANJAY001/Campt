import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  UserPlus,
  Mail,
  ShieldCheck,
  ShieldOff,
  CalendarClock,
  Check,
  X,
  UploadCloud,
  Bell,
} from 'lucide-react';
import { useDataStore } from '../../store/dataStore';
import {
  inviteClientPortalAccount,
  pushClientNotification,
  resendClientPortalInvite,
  resolveScheduleChangeRequest,
  setClientPortalAccessActive,
} from '../../services/clientPortalService';
import { formatDateIN, formatRelativeTime } from '../../lib/dates';
import type { Client, ScheduleChangeRequest, Video } from '../../types/domain';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { FieldWrapper, TextArea, TextInput } from '../ui/FormField';
import { useToast } from '../ui/Toast';

export function ClientPortalAccessPanel({
  client,
  clientVideos,
}: {
  client: Client;
  clientVideos: Video[];
}) {
  const { state, firebaseConfigured } = useDataStore();
  const { pushToast } = useToast();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState(client.email);
  const [inviteName, setInviteName] = useState(client.name);
  const [busy, setBusy] = useState(false);

  const [reviewReq, setReviewReq] = useState<ScheduleChangeRequest | null>(null);
  const [reviewAction, setReviewAction] = useState<'approved' | 'declined'>('approved');
  const [adminNote, setAdminNote] = useState('');

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMsg, setNotifMsg] = useState('');

  const linkedAccount = (state.portalAccounts ?? []).find(
    (u) => u.role === 'client' && u.clientId === client.id,
  );
  const portalSubmittedVideos = clientVideos.filter((v) => v.submittedByClient);
  const scheduleReqs = (state.scheduleChangeRequests ?? []).filter((r) => r.clientId === client.id);
  const clientNotifs = (state.notifications ?? [])
    .filter((n) => n.clientId === client.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const performedBy = state.settings.adminName || state.settings.adminEmail || 'Admin';

  const handleInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseConfigured) {
      pushToast('Connect Firebase to invite live client accounts.', 'error');
      return;
    }
    setBusy(true);
    try {
      await inviteClientPortalAccount({
        client,
        email: inviteEmail.trim(),
        displayName: inviteName.trim() || client.name,
        performedBy,
      });
      pushToast(`Activation invite sent to ${inviteEmail.trim()}.`);
      setInviteOpen(false);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to create portal account.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (!linkedAccount) return;
    setBusy(true);
    try {
      await resendClientPortalInvite(linkedAccount.email);
      pushToast(`Activation/reset email re-sent to ${linkedAccount.email}.`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to resend email.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async () => {
    if (!linkedAccount) return;
    setBusy(true);
    try {
      await setClientPortalAccessActive({
        userUid: linkedAccount.uid,
        isActive: !linkedAccount.isActive,
        clientId: client.id,
        channelName: client.channelName,
        performedBy,
      });
      pushToast(linkedAccount.isActive ? 'Client portal access deactivated.' : 'Client portal access activated.');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update access.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleResolveRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewReq) return;
    const vid = clientVideos.find((v) => v.id === reviewReq.videoId);
    setBusy(true);
    try {
      await resolveScheduleChangeRequest({
        requestId: reviewReq.id,
        clientId: client.id,
        videoId: reviewReq.videoId,
        videoTitle: vid?.title ?? 'Video',
        status: reviewAction,
        adminNote,
        performedBy,
      });
      pushToast(`Schedule change request ${reviewAction}.`);
      setReviewReq(null);
      setAdminNote('');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to resolve request.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSendNotification = async (e: FormEvent) => {
    e.preventDefault();
    if (!notifTitle.trim() || !notifMsg.trim()) return;
    setBusy(true);
    try {
      await pushClientNotification({
        clientId: client.id,
        type: 'video_submitted',
        title: notifTitle.trim(),
        message: notifMsg.trim(),
        linkPath: '/portal',
      });
      pushToast('Notification sent to client portal.');
      setNotifTitle('');
      setNotifMsg('');
      setNotifOpen(false);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to send notification.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Portal Account Card */}
      <div className="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">Client Portal Account</h3>
            {linkedAccount ? (
              <Badge tone={linkedAccount.isActive ? 'success' : 'danger'}>
                {linkedAccount.isActive ? 'Active Access' : 'Deactivated'}
              </Badge>
            ) : (
              <Badge tone="neutral">Not Invited</Badge>
            )}
          </div>
          {linkedAccount ? (
            <p className="text-[13px] text-[var(--text-secondary)]">
              {linkedAccount.displayName} ({linkedAccount.email})
              {linkedAccount.invitedAt ? ` · Invited ${formatDateIN(linkedAccount.invitedAt)}` : ''}
            </p>
          ) : (
            <p className="text-[13px] text-[var(--text-muted)]">
              Invite this client to access their own videos, submit footage, approve edits, view schedules, and download invoices.
            </p>
          )}
          {!firebaseConfigured && (
            <p className="text-[12px] text-[var(--status-warning-text)]">
              Demo Mode: Portal account invitations require live Firebase Auth.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {linkedAccount ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => setNotifOpen(true)} disabled={!firebaseConfigured || busy}>
                <Bell className="h-3.5 w-3.5" aria-hidden="true" /> Notify
              </Button>
              <Button variant="secondary" size="sm" onClick={() => void handleResend()} disabled={!firebaseConfigured || busy}>
                <Mail className="h-3.5 w-3.5" aria-hidden="true" /> Resend Invite
              </Button>
              <Button
                variant={linkedAccount.isActive ? 'danger' : 'primary'}
                size="sm"
                onClick={() => void handleToggleActive()}
                disabled={!firebaseConfigured || busy}
              >
                {linkedAccount.isActive ? (
                  <>
                    <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" /> Deactivate
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Activate
                  </>
                )}
              </Button>
            </>
          ) : (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setInviteEmail(client.email);
                setInviteName(client.name);
                setInviteOpen(true);
              }}
              disabled={!firebaseConfigured}
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" /> Create &amp; Invite Account
            </Button>
          )}
        </div>
      </div>

      {/* Pending Schedule Change Requests */}
      <section className="card-surface overflow-hidden">
        <div className="border-b border-[var(--border-default)] px-5 py-3.5 flex items-center justify-between">
          <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
            Schedule Change Requests
          </h3>
          <span className="text-[12px] text-[var(--text-muted)]">
            {scheduleReqs.filter((r) => r.status === 'pending').length} pending
          </span>
        </div>
        {scheduleReqs.length === 0 ? (
          <p className="px-5 py-6 text-center text-[13px] text-[var(--text-muted)]">No schedule change requests from this client.</p>
        ) : (
          <div className="divide-y divide-[var(--border-default)]">
            {scheduleReqs.map((req) => {
              const vid = clientVideos.find((v) => v.id === req.videoId);
              return (
                <div key={req.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px]">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/videos/${req.videoId}`} className="font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] hover:underline">
                        {vid?.title ?? 'Video'}
                      </Link>
                      <Badge tone={req.status === 'approved' ? 'success' : req.status === 'declined' ? 'danger' : 'warning'}>
                        {req.status.charAt(0).toUpperCase() + req.status.slice(1)}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                      Requested: <span className="font-medium tabular-nums">{formatDateIN(req.requestedDate)}</span>
                      {req.currentDate ? ` (current: ${formatDateIN(req.currentDate)})` : ''} · {req.reason}
                    </p>
                  </div>
                  {req.status === 'pending' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setReviewReq(req);
                          setReviewAction('approved');
                          setAdminNote('');
                        }}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" /> Approve
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setReviewReq(req);
                          setReviewAction('declined');
                          setAdminNote('');
                        }}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" /> Decline
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Videos Submitted via Portal */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="card-surface overflow-hidden">
          <div className="border-b border-[var(--border-default)] px-5 py-3.5 flex items-center justify-between">
            <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
              <UploadCloud className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
              Portal Footage Submissions
            </h3>
            <span className="text-[12px] text-[var(--text-muted)]">{portalSubmittedVideos.length}</span>
          </div>
          {portalSubmittedVideos.length === 0 ? (
            <p className="px-5 py-6 text-center text-[13px] text-[var(--text-muted)]">No videos submitted through the client portal yet.</p>
          ) : (
            <ul className="divide-y divide-[var(--border-default)]">
              {portalSubmittedVideos.map((v) => (
                <li key={v.id} className="px-5 py-3 flex items-center justify-between gap-3 text-[13px]">
                  <Link to={`/videos/${v.id}`} className="font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] hover:underline truncate">
                    {v.title}
                  </Link>
                  <span className="text-[12px] text-[var(--text-muted)] tabular-nums whitespace-nowrap">
                    {formatDateIN(v.receivedDate)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card-surface overflow-hidden">
          <div className="border-b border-[var(--border-default)] px-5 py-3.5 flex items-center justify-between">
            <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-2">
              <Bell className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
              Recent Client Notifications
            </h3>
            <span className="text-[12px] text-[var(--text-muted)]">{clientNotifs.length}</span>
          </div>
          {clientNotifs.length === 0 ? (
            <p className="px-5 py-6 text-center text-[13px] text-[var(--text-muted)]">No notifications sent yet.</p>
          ) : (
            <ul className="divide-y divide-[var(--border-default)]">
              {clientNotifs.slice(0, 6).map((n) => (
                <li key={n.id} className="px-5 py-3 flex items-start justify-between gap-3 text-[12.5px]">
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--text-primary)]">{n.title}</p>
                    <p className="text-[var(--text-muted)] truncate">{n.message}</p>
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)] tabular-nums whitespace-nowrap">
                    {formatRelativeTime(n.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Invite Modal */}
      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Create & Invite Client Portal Account"
        description={`Links a login strictly to "${client.channelName}". A password-setup email is sent automatically without signing you out.`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setInviteOpen(false)} disabled={busy}>Cancel</Button>
            <Button variant="primary" type="submit" form="invite-client-form" disabled={busy}>
              {busy ? 'Inviting...' : 'Create & Send Invite'}
            </Button>
          </>
        }
      >
        <form id="invite-client-form" onSubmit={handleInvite} className="space-y-4">
          <FieldWrapper id="inv-name" label="Client Display Name" required>
            <TextInput id="inv-name" value={inviteName} onChange={(e) => setInviteName(e.target.value)} required />
          </FieldWrapper>
          <FieldWrapper id="inv-email" label="Client Login Email" required helper="Must be unique across Firebase Auth.">
            <TextInput id="inv-email" type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} required />
          </FieldWrapper>
        </form>
      </Modal>

      {/* Review Schedule Change Modal */}
      <Modal
        open={Boolean(reviewReq)}
        onClose={() => setReviewReq(null)}
        title={reviewAction === 'approved' ? 'Approve Schedule Change Request' : 'Decline Schedule Change Request'}
        description={
          reviewReq
            ? `Requested date: ${formatDateIN(reviewReq.requestedDate)}. Note: update the Content Calendar separately if approving a new publish slot.`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setReviewReq(null)} disabled={busy}>Cancel</Button>
            <Button variant={reviewAction === 'declined' ? 'danger' : 'primary'} type="submit" form="resolve-scr-form" disabled={busy}>
              {busy ? 'Saving...' : reviewAction === 'approved' ? 'Mark Approved' : 'Mark Declined'}
            </Button>
          </>
        }
      >
        <form id="resolve-scr-form" onSubmit={handleResolveRequest} className="space-y-4">
          <FieldWrapper id="scr-note" label="Note for Client (optional)">
            <TextArea id="scr-note" value={adminNote} onChange={(e) => setAdminNote(e.target.value)} placeholder="Add any context about the upload slot..." />
          </FieldWrapper>
        </form>
      </Modal>

      {/* Manual Notification Modal */}
      <Modal
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Send Portal Notification"
        description={`Shows in the client's notification center for "${client.channelName}".`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setNotifOpen(false)} disabled={busy}>Cancel</Button>
            <Button variant="primary" type="submit" form="send-notif-form" disabled={busy}>
              {busy ? 'Sending...' : 'Send Notification'}
            </Button>
          </>
        }
      >
        <form id="send-notif-form" onSubmit={handleSendNotification} className="space-y-4">
          <FieldWrapper id="notif-title" label="Title" required>
            <TextInput id="notif-title" value={notifTitle} onChange={(e) => setNotifTitle(e.target.value)} required />
          </FieldWrapper>
          <FieldWrapper id="notif-msg" label="Message" required>
            <TextArea id="notif-msg" value={notifMsg} onChange={(e) => setNotifMsg(e.target.value)} required />
          </FieldWrapper>
        </form>
      </Modal>
    </div>
  );
}
