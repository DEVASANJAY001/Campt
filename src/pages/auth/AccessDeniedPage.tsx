import { signOut } from 'firebase/auth';
import { LogOut } from 'lucide-react';
import { getFirebaseServices } from '../../lib/firebase';
import { useAuthRole } from '../../store/authRoleStore';
import { Button } from '../../components/ui/Button';
import { AuthBackdrop } from '../../components/auth/AuthBackdrop';
import { StudioLogoMark } from '../../components/brand/StudioLogo';

export function AccessDeniedPage() {
  const { firebaseUser } = useAuthRole();

  const handleSignOut = async () => {
    const { auth } = getFirebaseServices();
    if (auth) await signOut(auth);
  };

  return (
    <AuthBackdrop>
      <div className="page-enter w-full max-w-[420px] mx-auto card-surface p-6 sm:p-7 space-y-5 shadow-md">
        <div className="flex items-center gap-3">
          <StudioLogoMark size="sm" />
          <div className="min-w-0">
            <h1 className="font-display text-[22px] font-medium tracking-[-0.02em] text-[var(--text-primary)] leading-tight">
              Access denied
            </h1>
            <p className="text-[13px] text-[var(--text-muted)] leading-snug truncate mt-0.5">
              {firebaseUser?.email}
            </p>
          </div>
        </div>

        <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
          Account deactivated or unauthorized. Contact your studio admin.
        </p>

        <Button
          variant="secondary"
          className="w-full justify-center h-10 text-[14px]"
          onClick={() => void handleSignOut()}
        >
          <LogOut className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          Sign Out
        </Button>
      </div>
    </AuthBackdrop>
  );
}
