import { useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  UserPlus,
} from 'lucide-react';
import { getFirebaseServices } from '../../lib/firebase';
import { Button } from '../ui/Button';
import { FieldWrapper, PasswordInput, TextInput } from '../ui/FormField';
import { AuthBackdrop } from './AuthBackdrop';
import { StudioLogoMark } from '../brand/StudioLogo';

type AuthMode = 'signin' | 'signup' | 'reset';

export function LiveAuthGate({
  loading,
  blockedStatus,
  userEmail,
  userUid,
}: {
  loading?: boolean;
  blockedStatus?: 'pending' | 'deactivated';
  userEmail?: string;
  userUid?: string;
}) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setNotice(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleSignOut = async () => {
    const { auth } = getFirebaseServices();
    if (auth) await signOut(auth);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const { auth, db } = getFirebaseServices();
    if (!auth) {
      setError('Firebase Auth is not initialized.');
      return;
    }

    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        setNotice(`Password reset link sent to ${email.trim()}. Check your inbox.`);
      } else if (mode === 'signup') {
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
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: displayName.trim() });
        if (db) {
          const now = new Date().toISOString();
          await setDoc(doc(db, 'users', cred.user.uid), {
            uid: cred.user.uid,
            email: cred.user.email ?? email.trim(),
            displayName: displayName.trim(),
            role: 'pending',
            clientId: '',
            createdAt: now,
            updatedAt: now,
          }).catch(() => {});
        }
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setError('Invalid email or password.');
      } else if (code === 'auth/email-already-in-use') {
        setError('An account with this email already exists. Switch to Sign In.');
      } else if (code === 'auth/weak-password') {
        setError('Password must be at least 6 characters.');
      } else if (code === 'auth/operation-not-allowed') {
        setError('Email/Password sign-in is disabled in Firebase Console → Authentication.');
      } else if (code === 'auth/too-many-requests') {
        setError('Too many attempts. Please wait a moment and try again.');
      } else {
        setError(err instanceof Error ? err.message : 'Authentication failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <AuthBackdrop>
        <div className="page-enter w-full max-w-sm mx-auto card-surface p-6 sm:p-7 flex flex-col items-center justify-center gap-3 text-center shadow-sm">
          <div className="flex items-center gap-2.5">
            <StudioLogoMark size="sm" />
            <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-primary)]" aria-hidden="true" />
          </div>
          <p className="font-display text-[18px] font-medium text-[var(--text-primary)]">
            Loading workspace...
          </p>
        </div>
      </AuthBackdrop>
    );
  }

  if (blockedStatus) {
    return (
      <AuthBackdrop>
        <div className="page-enter w-full max-w-[440px] mx-auto card-surface p-6 sm:p-7 space-y-5 shadow-md">
          <div className="flex items-center gap-3">
            <StudioLogoMark size="sm" />
            <div className="min-w-0">
              <h1 className="font-display text-[22px] font-medium tracking-[-0.02em] text-[var(--text-primary)] leading-tight">
                {blockedStatus === 'deactivated' ? 'Portal deactivated' : 'Account pending'}
              </h1>
              {userEmail && (
                <p className="text-[13px] text-[var(--text-muted)] leading-snug truncate mt-0.5">{userEmail}</p>
              )}
            </div>
          </div>

          <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
            {blockedStatus === 'deactivated'
              ? 'Access deactivated by your studio admin.'
              : 'Waiting for your studio admin to link your workspace.'}
          </p>

          {userUid && (
            <div className="card-warm px-3.5 py-2.5 text-[12px] flex items-center justify-between gap-2">
              <span className="text-[var(--text-muted)]">Your UID</span>
              <code className="font-mono text-[11px] select-all rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-0.5 text-[var(--text-primary)] truncate max-w-[240px]">
                {userUid}
              </code>
            </div>
          )}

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

  return (
    <AuthBackdrop>
      <div className="page-enter w-full max-w-[440px] mx-auto card-surface p-6 sm:p-7 space-y-5 shadow-md">
        <div className="flex items-center gap-3">
          <StudioLogoMark size="sm" />
          <div>
            <h1 className="font-display text-[22px] font-medium tracking-[-0.02em] text-[var(--text-primary)] leading-tight">
              Studio Portal
            </h1>
            <p className="text-[13px] text-[var(--text-muted)] leading-snug mt-0.5">
              {mode === 'signin'
                ? 'Sign in to open your workspace.'
                : mode === 'reset'
                  ? 'We’ll email you a one-click reset link.'
                  : 'Accounts activate once linked by your studio admin.'}
            </p>
          </div>
        </div>

        {/* Mode Toggle */}
        <div
          role="tablist"
          aria-label="Authentication mode"
          className="grid grid-cols-3 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/70 p-1 text-[12.5px] gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            onClick={() => switchMode('signin')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-[7px] py-2 font-medium transition-all ${
              mode === 'signin'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <LogIn className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'reset'}
            onClick={() => switchMode('reset')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-[7px] py-2 font-medium transition-all ${
              mode === 'reset'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Reset
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            onClick={() => switchMode('signup')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-[7px] py-2 font-medium transition-all ${
              mode === 'signup'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Register
          </button>
        </div>

        {notice && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-[9px] border border-[#16a34a]/35 bg-[var(--status-success-bg)] px-3 py-2.5 text-[12.5px] text-[var(--status-success-text)]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{notice}</span>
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
          {mode === 'signup' && (
            <FieldWrapper id="gate-name" label="Full Name" required>
              <TextInput
                id="gate-name"
                type="text"
                required
                autoComplete="name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
              />
            </FieldWrapper>
          )}
          <FieldWrapper id="gate-email" label="Email" required>
            <TextInput
              id="gate-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@channel.in"
            />
          </FieldWrapper>
          {mode !== 'reset' && (
            <FieldWrapper id="gate-password" label="Password" required>
              <PasswordInput
                id="gate-password"
                required
                minLength={mode === 'signup' ? 6 : undefined}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
              />
            </FieldWrapper>
          )}
          {mode === 'signup' && (
            <FieldWrapper id="gate-confirm" label="Confirm Password" required>
              <PasswordInput
                id="gate-confirm"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
              />
            </FieldWrapper>
          )}
          <Button type="submit" variant="primary" className="w-full justify-center h-10 text-[14px]" loading={busy}>
            {mode === 'reset' ? 'Send Reset Link' : mode === 'signup' ? 'Create Account' : 'Sign In'}
          </Button>
        </form>
      </div>
    </AuthBackdrop>
  );
}
