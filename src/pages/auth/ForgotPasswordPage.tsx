import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { sendPasswordResetEmail } from 'firebase/auth';
import { AlertCircle, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { getFirebaseServices } from '../../lib/firebase';
import { normalizeEmail } from '../../lib/authRules';
import { Button } from '../../components/ui/Button';
import { FieldWrapper, TextInput } from '../../components/ui/FormField';
import { AuthBackdrop } from '../../components/auth/AuthBackdrop';
import { StudioLogoMark } from '../../components/brand/StudioLogo';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const { auth } = getFirebaseServices();
    if (!auth) {
      setError('Firebase Auth is not initialized.');
      return;
    }
    setBusy(true);
    setError(null);
    setSent(false);
    try {
      await sendPasswordResetEmail(auth, normalizeEmail(email));
      setSent(true);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/user-not-found') {
        setError('No account found with this email address.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to send reset email.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthBackdrop>
      <div className="page-enter w-full max-w-[420px] mx-auto card-surface p-6 sm:p-7 space-y-5 shadow-md">
        <div className="flex items-center gap-3">
          <StudioLogoMark size="sm" />
          <div>
            <h1 className="font-display text-[22px] font-medium tracking-[-0.02em] text-[var(--text-primary)] leading-tight">
              Forgot password
            </h1>
            <p className="text-[13px] text-[var(--text-muted)] leading-snug mt-0.5">
              We&apos;ll email you a one-click reset link.
            </p>
          </div>
        </div>

        {sent && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-[9px] border border-[#16a34a]/35 bg-[var(--status-success-bg)] px-3 py-2.5 text-[12.5px] text-[var(--status-success-text)]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Reset link sent to <strong>{normalizeEmail(email)}</strong>.
            </span>
          </div>
        )}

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
          <FieldWrapper id="fp-email" label="Email" required>
            <TextInput
              id="fp-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
            />
          </FieldWrapper>

          <Button type="submit" variant="primary" className="w-full justify-center h-10 text-[14px]" loading={busy}>
            Send Reset Link
          </Button>
        </form>

        <div className="border-t border-[var(--border-default)] pt-4 text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--accent-primary)] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Back to Sign In
          </Link>
        </div>
      </div>
    </AuthBackdrop>
  );
}
