import { signOut } from 'firebase/auth';
import { LogOut, ShieldAlert } from 'lucide-react';
import { getFirebaseServices } from '../../lib/firebase';
import { useAuthRole } from '../../store/authRoleStore';
import { Button } from '../../components/ui/Button';
import { AuthBackdrop } from '../../components/auth/AuthBackdrop';

export function AccessDeniedPage() {
  const { firebaseUser } = useAuthRole();

  const handleSignOut = async () => {
    const { auth } = getFirebaseServices();
    if (auth) await signOut(auth);
  };

  return (
    <AuthBackdrop>
      <div className="w-full max-w-md card-surface p-6 sm:p-7 space-y-5 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)]">
            <ShieldAlert className="h-5 w-5" strokeWidth={1.65} aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-[18px] font-semibold text-[var(--text-primary)] leading-tight">
              Access Denied
            </h1>
            <p className="text-[12.5px] text-[var(--text-muted)] leading-tight">
              {firebaseUser?.email}
            </p>
          </div>
        </div>

        <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
          Your account is currently deactivated or not authorised to access this workspace. Contact your primary studio administrator if you believe this is a mistake.
        </p>

        <Button variant="secondary" className="w-full justify-center" onClick={() => void handleSignOut()}>
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign Out
        </Button>
      </div>
    </AuthBackdrop>
  );
}
