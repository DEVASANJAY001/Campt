import { useState, type FormEvent } from 'react';
import {
  Shield,
  ShieldCheck,
  ShieldOff,
  UserPlus,
  Mail,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useDataStore } from '../../store/dataStore';
import { useAuthRole } from '../../store/authRoleStore';
import {
  createAdminAccountInvite,
  removeAdminAccess,
  revokeAdminInvitation,
  setAdminActiveStatus,
} from '../../services/authManagementService';
import { resendClientPortalInvite } from '../../services/clientPortalService';
import { canModifyAdminAccount, isInvitationExpired } from '../../lib/authRules';
import { formatDateIN, formatRelativeTime } from '../../lib/dates';
import type { UserAccount } from '../../types/domain';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { FieldWrapper, TextInput } from '../ui/FormField';
import { useToast } from '../ui/Toast';

export function AdminManagementSection() {
  const { state, firebaseConfigured } = useDataStore();
  const { firebaseUser } = useAuthRole();
  const { pushToast } = useToast();

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const [confirmTarget, setConfirmTarget] = useState<{ user: UserAccount; action: 'deactivate' | 'remove' } | null>(null);

  const allUsers = state.portalAccounts ?? [];
  const admins = allUsers
    .filter((u) => u.role === 'admin')
    .sort((a, b) => Number(Boolean(b.isPrimaryAdmin)) - Number(Boolean(a.isPrimaryAdmin)) || (a.email || '').localeCompare(b.email || ''));
  const invites = state.adminInvitations ?? [];

  const actorUid = firebaseUser?.uid ?? '';
  const actorEmail = firebaseUser?.email ?? state.settings.adminEmail ?? 'Admin';

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseConfigured) {
      pushToast('Connect Firebase to invite additional admins.', 'error');
      return;
    }
    setBusy(true);
    try {
      await createAdminAccountInvite({
        name,
        email,
        existingUsers: allUsers,
        existingInvites: invites,
        performedByUid: actorUid,
        performedByEmail: actorEmail,
      });
      pushToast(`Admin invitation sent to ${email.trim().toLowerCase()}.`);
      setName('');
      setEmail('');
      setCreateOpen(false);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to create admin invitation.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleActivate = async (target: UserAccount) => {
    setBusy(true);
    try {
      await setAdminActiveStatus({ target, isActive: true, actorUid, actorEmail });
      pushToast(`Reactivated admin "${target.email}".`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to reactivate admin.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!confirmTarget) return;
    setBusy(true);
    try {
      if (confirmTarget.action === 'deactivate') {
        await setAdminActiveStatus({ target: confirmTarget.user, isActive: false, actorUid, actorEmail });
        pushToast(`Deactivated admin "${confirmTarget.user.email}".`);
      } else {
        await removeAdminAccess({ target: confirmTarget.user, actorUid, actorEmail });
        pushToast(`Removed admin access for "${confirmTarget.user.email}".`);
      }
      setConfirmTarget(null);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="admin-management" className="card-surface overflow-hidden">
      <div className="border-b border-[var(--border-default)] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Shield className="h-5 w-5 text-[var(--accent-primary)] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)]">Admin Management</h2>
            <p className="text-[12.5px] text-[var(--text-muted)]">
              Create and manage additional authorised administrators. Primary admin accounts are protected from accidental removal.
            </p>
          </div>
        </div>
        <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)} disabled={!firebaseConfigured}>
          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
          Create New Admin
        </Button>
      </div>

      {/* Registered Admins Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)]/50 text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              <th className="px-5 py-2.5">Admin</th>
              <th className="px-3 py-2.5">Role &amp; Status</th>
              <th className="px-3 py-2.5 hidden sm:table-cell">Created</th>
              <th className="px-3 py-2.5 hidden md:table-cell">Last Login</th>
              <th className="px-5 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-default)] text-[13px]">
            {admins.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-6 text-center text-[var(--text-muted)]">
                  {firebaseConfigured
                    ? 'No admin records loaded yet.'
                    : 'Demo Mode: connect Firebase to manage live admin accounts.'}
                </td>
              </tr>
            ) : (
              admins.map((adm) => {
                const guard = canModifyAdminAccount(adm, actorUid);
                const isActive = adm.isActive !== false;
                return (
                  <tr key={adm.uid}>
                    <td className="px-5 py-3">
                      <p className="font-medium text-[var(--text-primary)]">{adm.displayName || 'Admin'}</p>
                      <p className="text-[12px] text-[var(--text-muted)]">{adm.email}</p>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={adm.isPrimaryAdmin ? 'info' : 'neutral'} dot={false}>
                          {adm.isPrimaryAdmin ? 'Primary Admin' : 'Admin'}
                        </Badge>
                        <Badge tone={isActive ? 'success' : 'danger'}>
                          {isActive ? (adm.accountStatus === 'invited' ? 'Invited' : 'Active') : 'Deactivated'}
                        </Badge>
                      </div>
                    </td>
                    <td className="px-3 py-3 tabular-nums text-[var(--text-muted)] hidden sm:table-cell whitespace-nowrap">
                      {adm.createdAt ? formatDateIN(adm.createdAt) : '—'}
                    </td>
                    <td className="px-3 py-3 tabular-nums text-[var(--text-muted)] hidden md:table-cell whitespace-nowrap">
                      {adm.lastLoginAt ? formatRelativeTime(adm.lastLoginAt) : '—'}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      {!guard.allowed ? (
                        <span className="text-[11.5px] text-[var(--text-muted)]">
                          {adm.isPrimaryAdmin ? 'Protected' : 'Current user'}
                        </span>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          {isActive ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={busy}
                              onClick={() => setConfirmTarget({ user: adm, action: 'deactivate' })}
                            >
                              <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" /> Deactivate
                            </Button>
                          ) : (
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={busy}
                              onClick={() => void handleActivate(adm)}
                            >
                              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Activate
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={busy}
                            onClick={() => setConfirmTarget({ user: adm, action: 'remove' })}
                            aria-label={`Remove admin access for ${adm.email}`}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-[#dc2626]" aria-hidden="true" />
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Admin Invitations History */}
      {invites.length > 0 && (
        <div className="border-t border-[var(--border-default)]">
          <div className="px-5 py-2.5 bg-[var(--bg-subtle)]/35 text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Admin Invitations
          </div>
          <div className="divide-y divide-[var(--border-default)]">
            {invites.map((inv) => {
              const expired = isInvitationExpired(inv);
              const badgeTone =
                inv.status === 'accepted' ? 'success' : inv.status === 'revoked' || expired ? 'danger' : 'warning';
              const label = expired ? 'Expired' : inv.status.charAt(0).toUpperCase() + inv.status.slice(1);
              return (
                <div key={inv.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-[12.5px]">
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--text-primary)]">{inv.name} · <span className="text-[var(--text-muted)] font-normal">{inv.email}</span></p>
                    <p className="text-[11.5px] text-[var(--text-muted)]">
                      Invited by {inv.invitedByEmail} on {formatDateIN(inv.createdAt)} · Expires {formatDateIN(inv.expiresAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={badgeTone}>{label}</Badge>
                    {inv.status === 'invited' && !expired && (
                      <>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busy}
                          onClick={() => {
                            void resendClientPortalInvite(inv.email)
                              .then(() => pushToast(`Invitation re-sent to ${inv.email}.`))
                              .catch((err) => pushToast(err instanceof Error ? err.message : 'Resend failed.', 'error'));
                          }}
                        >
                          <Mail className="h-3.5 w-3.5" aria-hidden="true" /> Resend
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          onClick={() => {
                            void revokeAdminInvitation({ invite: inv, actorEmail })
                              .then(() => pushToast('Invitation revoked.'))
                              .catch((err) => pushToast(err instanceof Error ? err.message : 'Revoke failed.', 'error'));
                          }}
                        >
                          <XCircle className="h-3.5 w-3.5 text-[#dc2626]" aria-hidden="true" /> Revoke
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Create New Admin Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Admin Account"
        description="Creates an authorised admin login and emails a secure password-setup link without signing you out."
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={busy}>Cancel</Button>
            <Button variant="primary" type="submit" form="create-admin-form" loading={busy}>
              Create &amp; Send Invite
            </Button>
          </>
        }
      >
        <form id="create-admin-form" onSubmit={handleCreate} className="space-y-4">
          <FieldWrapper id="new-adm-name" label="Full Name" required>
            <TextInput id="new-adm-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sanjay Kumar" />
          </FieldWrapper>
          <FieldWrapper id="new-adm-email" label="Email Address" required helper="They will receive a secure link to set their own password.">
            <TextInput id="new-adm-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@yourdomain.com" />
          </FieldWrapper>
        </form>
      </Modal>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={() => void handleConfirm()}
        loading={busy}
        variant="danger"
        title={
          confirmTarget?.action === 'remove'
            ? `Remove admin access for "${confirmTarget.user.email}"?`
            : `Deactivate admin "${confirmTarget?.user.email}"?`
        }
        description={
          confirmTarget?.action === 'remove'
            ? 'Their Admin role will be removed immediately and they will lose access to all studio data.'
            : 'They will be blocked from signing in to the Admin Console immediately until reactivated.'
        }
        confirmLabel={confirmTarget?.action === 'remove' ? 'Remove Admin Access' : 'Deactivate Admin'}
      />
    </section>
  );
}
