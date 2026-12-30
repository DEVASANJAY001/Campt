import { useState } from 'react';
import { sendEmailVerification, signOut } from 'firebase/auth';
import { CheckCircle2, LogOut, Mail, RefreshCw } from 'lucide-react';
import { getFirebaseServices } from '../../lib/firebase';
import { useAuthRole } from '../../store/authRoleStore';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import { AuthBackdrop } from '../../components/auth/AuthBackdrop';
import { StudioLogoMark } from '../../components/brand/StudioLogo';

export function AccountPendingPage() {
  const { firebaseUser, refreshAccount } = useAuthRole();
  const { pushToast } = useToast();
  const [busy, setBusy] = useState(false);

  const handleRefresh = async () => {
    setBusy(true);
    try {
      await refreshAccount();
      pushToast('Checked account mapping status.');
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerify = async () => {
    if (!firebaseUser) return;
    setBusy(true);
    try {
      await sendEmailVerification(firebaseUser);
      pushToast(`Verification email sent to ${firebaseUser.email}.`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to send verification email.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    const { auth } = getFirebaseServices();
    if (auth) await signOut(auth);
  };

  return (
    <AuthBackdrop>
      <div className="page-enter w-full max-w-[440px] mx-auto card-surface p-6 sm:p-7 space-y-5 shadow-md">
        <div className="flex items-center gap-3">
          <StudioLogoMark size="sm" />
          <div className="min-w-0">
            <h1 className="font-display text-[22px] font-medium tracking-[-0.02em] text-[var(--text-primary)] leading-tight">
              Account pending
            </h1>
            <p className="text-[13px] text-[var(--text-muted)] leading-snug truncate mt-0.5">
              {firebaseUser?.email}
            </p>
          </div>
        </div>

        <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
          Waiting for your studio admin to link your workspace.
        </p>

        <div className="card-warm p-3.5 space-y-2 text-[12.5px]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--text-muted)]">Email verification</span>
            {firebaseUser?.emailVerified ? (
              <span className="inline-flex items-center gap-1 font-medium text-[var(--status-success-text)]">
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" /> Verified
              </span>
            ) : (
              <span className="font-medium text-[var(--status-warning-text)]">Pending</span>
            )}
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--text-muted)]">Account UID</span>
            <code className="font-mono text-[11px] select-all rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-0.5 text-[var(--text-primary)] truncate max-w-[210px]">
              {firebaseUser?.uid}
            </code>
          </div>
        </div>

        <div className="space-y-2.5">
          <Button
            variant="primary"
            className="w-full justify-center h-10 text-[14px]"
            loading={busy}
            onClick={() => void handleRefresh()}
          >
            <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Check Status
          </Button>
          {!firebaseUser?.emailVerified && (
            <Button
              variant="secondary"
              className="w-full justify-center h-10"
              disabled={busy}
              onClick={() => void handleResendVerify()}
            >
              <Mail className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Resend Verification Email
            </Button>
          )}
          <Button
            variant="ghost"
            className="w-full justify-center h-9"
            onClick={() => void handleSignOut()}
          >
            <LogOut className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Sign Out
          </Button>
        </div>
      </div>
    </AuthBackdrop>
  );
}
