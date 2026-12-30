import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Mail,
  Link2,
  Unlink,
  ShieldCheck,
  ShieldOff,
  CalendarClock,
  Check,
  X,
  UploadCloud,
  Bell,
  Send,
  Pencil,
} from 'lucide-react';
import { useDataStore } from '../../store/dataStore';
import {
  pushClientNotification,
  resendClientPortalInvite,
  resolveScheduleChangeRequest,
  setClientPortalAccessActive,
} from '../../services/clientPortalService';
import {
  mapClientEmail,
  sendClientEmailInvitation,
  unlinkClientAccount,
} from '../../services/authManagementService';
import { findAllClientsWithMappedEmail, findExistingUserByEmail, getLinkedClientIds } from '../../lib/authRules';
import { formatDateIN, formatRelativeTime } from '../../lib/dates';
import type { Client, ScheduleChangeRequest, Video } from '../../types/domain';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';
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

  const [mapOpen, setMapOpen] = useState(false);
  const [mapEmail, setMapEmail] = useState(client.mappedEmail || client.email);
  const [busy, setBusy] = useState(false);

  const [unlinkOpen, setUnlinkOpen] = useState(false);

  const [reviewReq, setReviewReq] = useState<ScheduleChangeRequest | null>(null);
  const [reviewAction, setReviewAction] = useState<'approved' | 'declined'>('approved');
  const [adminNote, setAdminNote] = useState('');

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMsg, setNotifMsg] = useState('');

  const allUsers = state.portalAccounts ?? [];
  const linkedAccount = allUsers.find(
    (u) =>
      (client.linkedUid && u.uid === client.linkedUid) ||
      (u.role === 'client' && getLinkedClientIds(u).includes(client.id)),
  );
  const mappedEmail = client.mappedEmail || linkedAccount?.email || '';
  const pendingCandidate = !linkedAccount && mappedEmail ? findExistingUserByEmail(allUsers, mappedEmail) : undefined;
  const siblingChannels = mappedEmail ? findAllClientsWithMappedEmail(state.clients, mappedEmail, client.id) : [];
  const modalSiblingChannels = mapEmail.trim()
    ? findAllClientsWithMappedEmail(state.clients, mapEmail, client.id)
    : [];

  const isLinked = Boolean(linkedAccount);
  const mappingStatus = client.mappingStatus ?? (isLinked ? (linkedAccount?.isActive ? 'active' : 'registered') : mappedEmail ? 'invited' : 'unmapped');
  const accountStatusLabel = linkedAccount
    ? linkedAccount.isActive === false
      ? 'Deactivated'
      : linkedAccount.accountStatus === 'active'
        ? 'Active'
        : linkedAccount.accountStatus === 'registered'
          ? 'Registered'
          : 'Invited'
    : mappedEmail
      ? 'Invited'
      : 'Not Mapped';

  const portalSubmittedVideos = clientVideos.filter((v) => v.submittedByClient);
  const scheduleReqs = (state.scheduleChangeRequests ?? []).filter((r) => r.clientId === client.id);
  const clientNotifs = (state.notifications ?? [])
    .filter((n) => n.clientId === client.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const performedBy = state.settings.adminName || state.settings.adminEmail || 'Admin';

  const handleMapEmail = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseConfigured) {
      pushToast('Connect Firebase to map live client accounts.', 'error');
      return;
    }
    setBusy(true);
    try {
      const res = await mapClientEmail({
        client,
        email: mapEmail,
        allClients: state.clients,
        allUsers,
        performedBy,
      });
      pushToast(
        res.linkedUser
          ? res.siblingChannels.length > 0
            ? `Linked "${res.mappedEmail}" — added to this creator's ${res.siblingChannels.length + 1}-channel switcher!`
            : `Mapped "${res.mappedEmail}" and automatically linked the existing registered account!`
          : `Mapped "${res.mappedEmail}". Send an invitation or wait for client registration.`,
      );
      setMapOpen(false);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to map client email.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSendInvite = async () => {
    const emailToInvite = mappedEmail || client.email;
    if (!emailToInvite) {
      setMapEmail(client.email);
      setMapOpen(true);
      return;
    }
    setBusy(true);
    try {
      const res = await sendClientEmailInvitation({
        client,
        email: emailToInvite,
        displayName: client.name,
        allClients: state.clients,
        allUsers,
        performedBy,
      });
      pushToast(
        res.wasExisting
          ? `Password setup / invitation email re-sent to ${emailToInvite}.`
          : `Invitation sent to ${emailToInvite} and linked to this client.`,
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to send invitation.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    const targetEmail = linkedAccount?.email || mappedEmail;
    if (!targetEmail) return;
    setBusy(true);
    try {
      await resendClientPortalInvite(targetEmail);
      pushToast(`Invitation / password-reset email re-sent to ${targetEmail}.`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to resend invitation.', 'error');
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

  const handleUnlink = async () => {
    setBusy(true);
    try {
      await unlinkClientAccount({ client, linkedUser: linkedAccount, performedBy });
      pushToast('Account unlinked and email mapping cleared.');
      setUnlinkOpen(false);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to unlink account.', 'error');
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
        linkPath: '/client/dashboard',
      });
      pushToast('Notification sent to client workspace.');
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
      {/* Client Email Mapping & Portal Account Card */}
      <section className="card-surface p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">Client Email Mapping &amp; Portal Access</h3>
              <Badge
                tone={
                  mappingStatus === 'active'
                    ? 'success'
                    : mappingStatus === 'registered'
                      ? 'info'
                      : mappingStatus === 'invited'
                        ? 'warning'
                        : 'neutral'
                }
              >
                {mappingStatus === 'unmapped'
                  ? 'Unmapped'
                  : mappingStatus.charAt(0).toUpperCase() + mappingStatus.slice(1)}
              </Badge>
            </div>
            <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
              Supports Scenario A (invite first), Scenario B (auto-link after self-signup), and multi-channel creators sharing one login email.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setMapEmail(mappedEmail || client.email);
                setMapOpen(true);
              }}
              disabled={!firebaseConfigured || busy}
            >
              {mappedEmail ? (
                <>
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Update Email
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" /> Map Email
                </>
              )}
            </Button>

            {!isLinked ? (
              <Button variant="primary" size="sm" onClick={() => void handleSendInvite()} disabled={!firebaseConfigured || busy}>
                <Send className="h-3.5 w-3.5" aria-hidden="true" /> Send Invitation
              </Button>
            ) : (
              <>
                <Button variant="secondary" size="sm" onClick={() => void handleResend()} disabled={!firebaseConfigured || busy}>
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" /> Resend Invitation
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setNotifOpen(true)} disabled={!firebaseConfigured || busy}>
                  <Bell className="h-3.5 w-3.5" aria-hidden="true" /> Notify
                </Button>
                <Button
                  variant={linkedAccount?.isActive ? 'secondary' : 'primary'}
                  size="sm"
                  onClick={() => void handleToggleActive()}
                  disabled={!firebaseConfigured || busy}
                >
                  {linkedAccount?.isActive ? (
                    <>
                      <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" /> Deactivate
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Activate
                    </>
                  )}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setUnlinkOpen(true)} disabled={!firebaseConfigured || busy}>
                  <Unlink className="h-3.5 w-3.5" aria-hidden="true" /> Unlink
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Mapping Metadata Grid */}
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/40 p-4 text-[13px]">
          <div>
            <dt className="text-[11.5px] font-medium text-[var(--text-muted)]">Client Name</dt>
            <dd className="mt-0.5 font-medium text-[var(--text-primary)]">{client.name}</dd>
          </div>
          <div>
            <dt className="text-[11.5px] font-medium text-[var(--text-muted)]">Mapped Email</dt>
            <dd className="mt-0.5 font-medium text-[var(--text-primary)] break-all">{mappedEmail || '— Not mapped yet —'}</dd>
          </div>
          <div>
            <dt className="text-[11.5px] font-medium text-[var(--text-muted)]">Firebase Account Linked</dt>
            <dd className="mt-0.5">
              <Badge tone={isLinked ? 'success' : 'neutral'}>{isLinked ? 'Yes' : 'No'}</Badge>
            </dd>
          </div>
          <div>
            <dt className="text-[11.5px] font-medium text-[var(--text-muted)]">Account Status</dt>
            <dd className="mt-0.5 font-medium text-[var(--text-primary)]">{accountStatusLabel}</dd>
          </div>
          <div>
            <dt className="text-[11.5px] font-medium text-[var(--text-muted)]">Email Mapping Status</dt>
            <dd className="mt-0.5 font-medium text-[var(--text-primary)] capitalize">{mappingStatus}</dd>
          </div>
          <div>
            <dt className="text-[11.5px] font-medium text-[var(--text-muted)]">Last Login</dt>
            <dd className="mt-0.5 tabular-nums text-[var(--text-secondary)]">
              {linkedAccount?.lastLoginAt ? formatRelativeTime(linkedAccount.lastLoginAt) : 'Never signed in'}
            </dd>
          </div>
        </dl>

        {siblingChannels.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/55 px-3.5 py-2.5 text-[12.5px] text-[var(--text-secondary)]">
            <span>
              Shared login with{' '}
              <strong>{siblingChannels.map((c) => c.channelName).join(', ')}</strong> — this creator sees a Channel Switcher and combined overview across all {siblingChannels.length + 1} channels.
            </span>
          </div>
        )}

        {pendingCandidate && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[9px] border border-[var(--accent-primary)]/30 bg-[var(--accent-soft)]/60 px-3.5 py-2.5 text-[12.5px] text-[var(--text-primary)]">
            <span>
              An existing registered account (<strong>{pendingCandidate.email}</strong>) matches this email! Click <strong>Update Email</strong> and save to auto-link it now.
            </span>
          </div>
        )}

        {!firebaseConfigured && (
          <p className="text-[12px] text-[var(--status-warning-text)]">
            Demo Mode: Email mapping and portal account invitations require live Firebase Auth.
          </p>
        )}
      </section>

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
                      <Button variant="secondary" size="sm" onClick={() => { setReviewReq(req); setReviewAction('approved'); setAdminNote(''); }}>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" /> Approve
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => { setReviewReq(req); setReviewAction('declined'); setAdminNote(''); }}>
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

      {/* Portal Submissions & Notifications */}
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

      {/* Map / Update Email Modal */}
      <Modal
        open={mapOpen}
        onClose={() => setMapOpen(false)}
        title={mappedEmail ? 'Update Mapped Client Email' : 'Map Client Email'}
        description={`Links an email address to "${client.channelName}". Multiple channels owned by the same creator can share one email to enable the portal Channel Switcher.`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setMapOpen(false)} disabled={busy}>Cancel</Button>
            <Button variant="primary" type="submit" form="map-client-email-form" loading={busy}>
              Map Client Email
            </Button>
          </>
        }
      >
        <form id="map-client-email-form" onSubmit={handleMapEmail} className="space-y-4">
          <FieldWrapper id="map-email" label="Client Email Address" required helper="Existing client emails add this channel to their Channel Switcher automatically.">
            <TextInput
              id="map-email"
              type="email"
              required
              value={mapEmail}
              onChange={(e) => setMapEmail(e.target.value)}
              placeholder="client@channel.com"
            />
          </FieldWrapper>
          {modalSiblingChannels.length > 0 && (
            <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/55 px-3 py-2 text-[12px] text-[var(--text-secondary)]">
              Already linked to <strong>{modalSiblingChannels.map((c) => c.channelName).join(', ')}</strong>. Saving will add <strong>{client.channelName}</strong> to their Channel Switcher.
            </div>
          )}
        </form>
      </Modal>

      {/* Unlink Confirmation */}
      <ConfirmDialog
        open={unlinkOpen}
        onClose={() => setUnlinkOpen(false)}
        onConfirm={() => void handleUnlink()}
        loading={busy}
        variant="danger"
        title="Unlink Client Portal Account?"
        description={
          siblingChannels.length > 0
            ? `This removes "${client.channelName}" from the creator's Channel Switcher. Their other channel(s) stay active and no videos, invoices, or payments are deleted.`
            : 'This clears the mapped email and reverts the linked Firebase account back to Pending. No client videos, invoices, or payments are deleted.'
        }
        confirmLabel="Unlink Account"
      />

      {/* Review Schedule Change Modal */}
      <Modal
        open={Boolean(reviewReq)}
        onClose={() => setReviewReq(null)}
        title={reviewAction === 'approved' ? 'Approve Schedule Change Request' : 'Decline Schedule Change Request'}
        description={reviewReq ? `Requested date: ${formatDateIN(reviewReq.requestedDate)}. Update the Content Calendar separately if moving the slot.` : undefined}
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
            <TextArea id="scr-note" value={adminNote} onChange={(e) => setAdminNote(e.target.value)} placeholder="Add context about the upload slot..." />
          </FieldWrapper>
        </form>
      </Modal>

      {/* Manual Notification Modal */}
      <Modal
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Send Portal Notification"
        description={`Shows inside the client workspace for "${client.channelName}".`}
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
