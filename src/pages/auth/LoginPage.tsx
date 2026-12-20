import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { AlertCircle, LogIn, Play } from 'lucide-react';
import { getFirebaseServices } from '../../lib/firebase';
import { Button } from '../../components/ui/Button';
import { FieldWrapper, TextInput } from '../../components/ui/FormField';
import { GoogleSignInButton } from '../../components/auth/GoogleSignInButton';
import { AuthBackdrop } from '../../components/auth/AuthBackdrop';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      <div className="w-full max-w-md card-surface p-6 sm:p-7 space-y-5 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#2563eb] text-white">
            <Play className="h-5 w-5 fill-current" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-[18px] font-semibold text-[var(--text-primary)] leading-tight">
              Sign in
            </h1>
            <p className="text-[12.5px] text-[var(--text-muted)] leading-tight">
              Access your workspace
            </p>
          </div>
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
            <LogIn className="h-4 w-4" aria-hidden="true" />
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
            Create a client account
          </Link>
        </div>
      </div>
    </AuthBackdrop>
  );
}
