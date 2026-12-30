import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { createUserWithEmailAndPassword, sendEmailVerification, updateProfile } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { AlertCircle, UserPlus } from 'lucide-react';
import { getFirebaseServices } from '../../lib/firebase';
import { normalizeEmail } from '../../lib/authRules';
import { Button } from '../../components/ui/Button';
import { FieldWrapper, PasswordInput, TextInput } from '../../components/ui/FormField';
import { GoogleSignInButton } from '../../components/auth/GoogleSignInButton';
import { AuthBackdrop } from '../../components/auth/AuthBackdrop';
import { StudioLogoMark } from '../../components/brand/StudioLogo';

export function RegisterPage() {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const { auth, db } = getFirebaseServices();
    if (!auth || !db) {
      setError('Firebase is not initialized.');
      return;
    }
    if (!displayName.trim()) {
      setError('Enter your full name.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const normalized = normalizeEmail(email);
      const cred = await createUserWithEmailAndPassword(auth, normalized, password);
      await updateProfile(cred.user, { displayName: displayName.trim() });
      await sendEmailVerification(cred.user).catch(() => {});

      const now = new Date().toISOString();
      // Strictly forced to role: 'pending', clientId: '', isActive: false, isPrimaryAdmin: false
      await setDoc(doc(db, 'users', cred.user.uid), {
        uid: cred.user.uid,
        email: normalized,
        displayName: displayName.trim(),
        role: 'pending',
        clientId: '',
        isActive: false,
        isPrimaryAdmin: false,
        accountStatus: 'registered',
        emailVerified: cred.user.emailVerified,
        lastLoginAt: now,
        createdAt: now,
        updatedAt: now,
      });
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/email-already-in-use') {
        setError('An account with this email already exists. Please sign in or reset your password.');
      } else if (code === 'auth/weak-password') {
        setError('Password must be at least 6 characters.');
      } else {
        setError(err instanceof Error ? err.message : 'Registration failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthBackdrop>
      <div className="page-enter w-full max-w-[440px] mx-auto card-surface p-6 sm:p-7 space-y-5 shadow-md">
        <div className="flex items-center gap-3">
          <StudioLogoMark size="sm" />
          <div>
            <h1 className="font-display text-[22px] font-medium tracking-[-0.02em] text-[var(--text-primary)] leading-tight">
              Create account
            </h1>
            <p className="text-[13px] text-[var(--text-muted)] leading-snug mt-0.5">
              Accounts activate once linked by your studio admin.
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
          <FieldWrapper id="reg-name" label="Full Name" required>
            <TextInput
              id="reg-name"
              required
              autoComplete="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your full name"
            />
          </FieldWrapper>
          <FieldWrapper id="reg-email" label="Email" required>
            <TextInput
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@channel.com"
            />
          </FieldWrapper>
          <FieldWrapper id="reg-pass" label="Password" required>
            <PasswordInput
              id="reg-pass"
              required
              minLength={6}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
            />
          </FieldWrapper>
          <FieldWrapper id="reg-confirm" label="Confirm Password" required>
            <PasswordInput
              id="reg-confirm"
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
            />
          </FieldWrapper>

          <Button type="submit" variant="primary" className="w-full justify-center h-10 text-[14px]" loading={busy}>
            <UserPlus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Create Account
          </Button>
        </form>

        <div className="relative flex items-center py-0.5" aria-hidden="true">
          <div className="flex-grow border-t border-[var(--border-default)]" />
          <span className="mx-3 shrink-0 text-[11.5px] uppercase tracking-wider text-[var(--text-muted)]">or</span>
          <div className="flex-grow border-t border-[var(--border-default)]" />
        </div>

        <GoogleSignInButton label="Continue with Google" onError={setError} disabled={busy} />

        <div className="border-t border-[var(--border-default)] pt-4 text-center text-[13px] text-[var(--text-muted)]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[var(--accent-primary)] hover:underline">
            Sign in
          </Link>
        </div>
      </div>
    </AuthBackdrop>
  );
}
