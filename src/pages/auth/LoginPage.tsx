import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { AlertCircle, ArrowRight, LogIn, Play, X } from 'lucide-react';
import { getFirebaseServices } from '../../lib/firebase';
import { Button } from '../../components/ui/Button';
import { FieldWrapper, TextInput } from '../../components/ui/FormField';
import { GoogleSignInButton } from '../../components/auth/GoogleSignInButton';
import { AuthBackdrop } from '../../components/auth/AuthBackdrop';

export function LoginPage() {
  const [loginOpen, setLoginOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loginOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        setLoginOpen(false);
        setError(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [loginOpen, busy]);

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

  return (
    <AuthBackdrop>
      {/* Simple, calm landing view */}
      <div className="w-full max-w-lg text-center space-y-6 px-2">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs">
          <Play className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        </div>

        <div className="space-y-2.5">
          <h1 className="text-[32px] sm:text-[38px] font-semibold tracking-[-0.03em] text-[var(--text-primary)] leading-tight">
            Studio workspace
          </h1>
          <p className="mx-auto max-w-sm text-[14.5px] text-[var(--text-secondary)] leading-relaxed">
            Video editing, upload schedules, and billing — kept simple in one place.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
          <Button
            type="button"
            variant="primary"
            className="h-11 px-6 text-[14px] w-full sm:w-auto justify-center"
            onClick={() => {
              setError(null);
              setLoginOpen(true);
            }}
          >
            Get started
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Button>
          <Link to="/register" className="w-full sm:w-auto">
            <Button
              type="button"
              variant="secondary"
              className="h-11 px-6 text-[14px] w-full justify-center"
            >
              Create account
            </Button>
          </Link>
        </div>
      </div>

      {/* Login Modal Window */}
      {loginOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="login-dialog-title"
        >
          <div
            className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px]"
            onClick={() => {
              if (!busy) {
                setLoginOpen(false);
                setError(null);
              }
            }}
            aria-hidden="true"
          />

          <div className="auth-modal-in relative z-10 w-full max-w-md card-surface p-6 sm:p-7 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)]">
                  <Play className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <div>
                  <h2 id="login-dialog-title" className="text-[17px] font-semibold text-[var(--text-primary)] leading-tight">
                    Sign in
                  </h2>
                  <p className="text-[12.5px] text-[var(--text-muted)] leading-tight">
                    Access your workspace
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close sign in dialog"
                disabled={busy}
                onClick={() => {
                  setLoginOpen(false);
                  setError(null);
                }}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors"
              >
                <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-[8px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] px-3 py-2.5 text-[12.5px] text-[var(--status-danger-text)]">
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
                  autoFocus
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                />
              </FieldWrapper>

              <FieldWrapper id="login-password" label="Password" required>
                <TextInput
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                />
              </FieldWrapper>

              <div className="flex items-center justify-end">
                <Link to="/forgot-password" className="text-[12.5px] font-medium text-[var(--accent-primary)] hover:underline">
                  Forgot password?
                </Link>
              </div>

              <Button type="submit" variant="primary" className="w-full justify-center" loading={busy}>
                <LogIn className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Sign In
              </Button>
            </form>

            <div className="relative flex items-center py-0.5" aria-hidden="true">
              <div className="flex-grow border-t border-[var(--border-default)]" />
              <span className="mx-3 shrink-0 text-[11.5px] uppercase tracking-wider text-[var(--text-muted)]">or</span>
              <div className="flex-grow border-t border-[var(--border-default)]" />
            </div>

            <GoogleSignInButton label="Sign in with Google" onError={setError} disabled={busy} />

            <div className="border-t border-[var(--border-default)] pt-4 text-center text-[13px] text-[var(--text-muted)]">
              New client?{' '}
              <Link to="/register" className="font-medium text-[var(--accent-primary)] hover:underline">
                Create account
              </Link>
            </div>
          </div>
        </div>
      )}
    </AuthBackdrop>
  );
}
