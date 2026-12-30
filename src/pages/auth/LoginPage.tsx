import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { AlertCircle, ArrowRight, LogIn } from 'lucide-react';
import { getFirebaseServices } from '../../lib/firebase';
import { Button } from '../../components/ui/Button';
import { FieldWrapper, PasswordInput, TextInput } from '../../components/ui/FormField';
import { Modal } from '../../components/ui/Modal';
import { GoogleSignInButton } from '../../components/auth/GoogleSignInButton';
import { AuthBackdrop } from '../../components/auth/AuthBackdrop';
import { StudioLogoMark } from '../../components/brand/StudioLogo';
import { StudioPreviewGraphic } from '../../components/brand/StudioPreviewGraphic';

export function LoginPage() {
  const [signInOpen, setSignInOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openSignIn = () => {
    setError(null);
    setSignInOpen(true);
  };

  const closeSignIn = () => {
    if (busy) return;
    setSignInOpen(false);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const { auth } = getFirebaseServices();
    if (!auth) {
      setError('Firebase Auth is not initialized.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
      setPassword('');
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setError('Invalid email or password.');
      } else if (code === 'auth/too-many-requests') {
        setError('Too many attempts. Please wait a moment and try again.');
      } else if (code === 'auth/user-disabled') {
        setError('This account has been disabled by an administrator.');
      } else {
        setError(err instanceof Error ? err.message : 'Sign in failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  const headerActions = (
    <>
      <Link to="/register" className="hidden sm:inline-flex">
        <Button variant="ghost" size="sm">
          Create account
        </Button>
      </Link>
      <Button variant="primary" size="sm" onClick={openSignIn}>
        <LogIn className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
        Sign in
      </Button>
    </>
  );

  return (
    <AuthBackdrop headerActions={headerActions}>
      <div className="page-enter grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Clean editorial intro + primary actions */}
        <section aria-labelledby="studio-welcome-heading" className="lg:col-span-5 space-y-6 text-center lg:text-left">
          <div className="space-y-3">
            <h1
              id="studio-welcome-heading"
              className="font-display text-[32px] sm:text-[40px] lg:text-[44px] font-medium tracking-[-0.025em] text-[var(--text-primary)] leading-[1.1]"
            >
              Studio desk for creators &amp; editors.
            </h1>
            <p className="text-[15.5px] text-[var(--text-secondary)] leading-relaxed max-w-md mx-auto lg:mx-0">
              Footage, edits, schedules, and INR billing.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3">
            <Button variant="primary" className="h-10 px-5 text-[14px]" onClick={openSignIn}>
              Sign in to workspace
              <ArrowRight className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
            </Button>
            <Link to="/register">
              <Button variant="secondary" className="h-10 px-5 text-[14px]">
                Create account
              </Button>
            </Link>
          </div>
        </section>

        {/* Visual Studio Pipeline Preview */}
        <section aria-label="Studio workflow preview" className="lg:col-span-7 flex justify-center lg:justify-end">
          <div className="w-full max-w-xl">
            <StudioPreviewGraphic />
          </div>
        </section>
      </div>

      {/* Sign In Popup Modal */}
      <Modal
        open={signInOpen}
        onClose={closeSignIn}
        title="Sign in"
        description="Access your FrameBill Studio workspace."
      >
        <div className="space-y-5">
          <div className="flex items-center gap-3 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-warm-tint)]/75 px-3.5 py-2.5">
            <StudioLogoMark size="sm" />
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-[var(--text-primary)] leading-tight">
                FrameBill Studio
              </p>
              <p className="text-[11.5px] text-[var(--text-muted)] leading-tight">
                Admin &amp; Creator Portal
              </p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[9px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] px-3 py-2.5 text-[12.5px] text-[var(--status-danger-text)]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <FieldWrapper id="login-email" label="Email Address" required>
              <TextInput
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
              />
            </FieldWrapper>

            <div className="space-y-1.5">
              <FieldWrapper id="login-password" label="Password" required>
                <PasswordInput
                  id="login-password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                />
              </FieldWrapper>

              <div className="flex items-center justify-end">
                <Link
                  to="/forgot-password"
                  onClick={closeSignIn}
                  className="text-[12.5px] font-medium text-[var(--accent-primary)] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
            </div>

            <Button type="submit" variant="primary" className="w-full justify-center h-10 text-[14px]" loading={busy}>
              <LogIn className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
              Sign In
            </Button>
          </form>

          <div className="relative flex items-center py-0.5" aria-hidden="true">
            <div className="flex-grow border-t border-[var(--border-default)]" />
            <span className="mx-3 shrink-0 text-[11.5px] uppercase tracking-wider text-[var(--text-muted)]">or</span>
            <div className="flex-grow border-t border-[var(--border-default)]" />
          </div>

          <GoogleSignInButton label="Sign in with Google" onError={setError} disabled={busy} />

          <div className="border-t border-[var(--border-default)] pt-3.5 text-center text-[13px] text-[var(--text-muted)]">
            New creator?{' '}
            <Link to="/register" onClick={closeSignIn} className="font-semibold text-[var(--accent-primary)] hover:underline">
              Create account
            </Link>
          </div>
        </div>
      </Modal>
    </AuthBackdrop>
  );
}
