import { useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { Play, AlertCircle, ShieldCheck, Loader2, LogIn, UserPlus, KeyRound, LogOut, CheckCircle2 } from 'lucide-react';
import { firebaseProjectId, getFirebaseServices } from '../../lib/firebase';
import { Button } from '../ui/Button';
import { FieldWrapper, TextInput } from '../ui/FormField';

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
      <div className="min-h-dvh flex items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-muted)] gap-2.5 text-[14px]">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-primary)]" aria-hidden="true" />
        Loading workspace ({firebaseProjectId})...
      </div>
    );
  }

  if (blockedStatus) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[var(--bg-canvas)] p-4">
        <div className="w-full max-w-md card-surface p-6 sm:p-7 space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-[17px] font-semibold text-[var(--text-primary)]">
                {blockedStatus === 'deactivated' ? 'Portal Access Deactivated' : 'Account Pending Activation'}
              </h1>
              <p className="text-[12.5px] text-[var(--text-muted)]">{userEmail}</p>
            </div>
          </div>

          <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
            {blockedStatus === 'deactivated'
              ? 'Your client portal access has been temporarily deactivated by the studio administrator. Please contact your account manager to reactivate access.'
              : 'Your login is created, but it is not linked to an active admin role or client workspace yet. Public registration cannot access business records automatically.'}
          </p>

          {userUid && (
            <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/50 px-3 py-2 text-[11.5px]">
              <span className="text-[var(--text-muted)]">Your UID: </span>
              <code className="font-mono select-all text-[var(--text-primary)]">{userUid}</code>
            </div>
          )}

          <Button variant="secondary" className="w-full justify-center" onClick={() => void handleSignOut()}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign Out
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex items-center justify-center bg-[var(--bg-canvas)] p-4">
      <div className="w-full max-w-md card-surface p-6 sm:p-7 space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#2563eb] text-white">
            <Play className="h-5 w-5 fill-current" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-[18px] font-semibold text-[var(--text-primary)] leading-tight">
              FrameBill Studio Portal
            </h1>
            <p className="text-[12.5px] text-[var(--text-muted)] leading-tight">
              Admin Console &amp; Client Workspace · <code className="text-[11px]">{firebaseProjectId}</code>
            </p>
          </div>
        </div>

        {/* Mode Toggle */}
        <div
          role="tablist"
          aria-label="Authentication mode"
          className="grid grid-cols-3 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/50 p-0.5 text-[12.5px]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            onClick={() => switchMode('signin')}
            className={`inline-flex items-center justify-center gap-1 rounded-[6px] py-2 font-medium transition-colors ${
              mode === 'signin'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'reset'}
            onClick={() => switchMode('reset')}
            className={`inline-flex items-center justify-center gap-1 rounded-[6px] py-2 font-medium transition-colors ${
              mode === 'reset'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            onClick={() => switchMode('signup')}
            className={`inline-flex items-center justify-center gap-1 rounded-[6px] py-2 font-medium transition-colors ${
              mode === 'signup'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Register
          </button>
        </div>

        <div className="flex items-start gap-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/50 px-3 py-2.5 text-[12px] text-[var(--text-secondary)]">
          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-[var(--accent-primary)]" aria-hidden="true" />
          <span>
            {mode === 'signin'
              ? 'Clients and admins sign in here. You are automatically routed to your authorized workspace.'
              : mode === 'reset'
                ? 'Enter your registered email address to receive a password reset or activation link.'
                : 'New accounts start as pending until linked by an administrator. No business data is exposed automatically.'}
          </span>
        </div>

        {notice && (
          <div role="status" className="flex items-start gap-2 rounded-[8px] border border-[#16a34a]/35 bg-[var(--status-success-bg)] px-3 py-2.5 text-[12.5px] text-[var(--status-success-text)]">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-[8px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] px-3 py-2.5 text-[12.5px] text-[var(--status-danger-text)]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <FieldWrapper id="gate-name" label="Full Name" required>
              <TextInput id="gate-name" type="text" required autoComplete="name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Your name" />
            </FieldWrapper>
          )}
          <FieldWrapper id="gate-email" label="Email Address" required>
            <TextInput id="gate-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@channel.in" />
          </FieldWrapper>
          {mode !== 'reset' && (
            <FieldWrapper id="gate-password" label="Password" required>
              <TextInput
                id="gate-password"
                type="password"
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
              <TextInput id="gate-confirm" type="password" required autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Re-enter password" />
            </FieldWrapper>
          )}
          <Button type="submit" variant="primary" className="w-full justify-center" loading={busy}>
            {mode === 'reset' ? 'Send Reset / Activation Link' : mode === 'signup' ? 'Create Account' : 'Sign In'}
          </Button>
        </form>
      </div>
    </div>
  );
}
