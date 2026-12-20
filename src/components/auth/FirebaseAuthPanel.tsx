import { useEffect, useState, type FormEvent } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import { ShieldCheck, LogOut, Database, AlertCircle } from 'lucide-react';
import { firebaseProjectId, getFirebaseServices, isFirebaseConfigured } from '../../lib/firebase';
import { Button } from '../ui/Button';
import { FieldWrapper, TextInput } from '../ui/FormField';
import { Badge } from '../ui/Badge';

export function useFirebaseAuthUser() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(!isFirebaseConfigured);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const { auth } = getFirebaseServices();
    if (!auth) return;
    const unsub = onAuthStateChanged(auth, (next) => {
      setUser(next);
      setReady(true);
    });
    return () => unsub();
  }, []);

  return { user, ready };
}

export function FirebaseAuthPanel() {
  const { user } = useFirebaseAuthUser();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isFirebaseConfigured) return null;

  const handleSignIn = async (e: FormEvent) => {
    e.preventDefault();
    const { auth } = getFirebaseServices();
    if (!auth) return;
    setBusy(true);
    setError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    const { auth } = getFirebaseServices();
    if (!auth) return;
    setBusy(true);
    try {
      await signOut(auth);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/40 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-primary)]">
          <Database className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
          Connected project: <code className="text-[12px]">{firebaseProjectId}</code>
        </div>
        <Badge tone={user ? 'success' : 'warning'}>
          {user ? 'Admin Signed In' : 'Sign-In Required for Sync'}
        </Badge>
      </div>

      {user ? (
        <div className="flex flex-wrap items-center justify-between gap-3 text-[12.5px]">
          <div className="space-y-0.5">
            <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
              <ShieldCheck className="h-4 w-4 text-[var(--status-success-dot)]" aria-hidden="true" />
              Signed in as <strong className="text-[var(--text-primary)]">{user.email}</strong>
            </span>
            <p className="text-[11.5px] text-[var(--text-muted)]">
              UID: <code className="rounded bg-[var(--bg-surface)] px-1 py-0.5 text-[11px] select-all">{user.uid}</code>
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void handleSignOut()} loading={busy}>
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSignIn} className="space-y-3">
          {error && (
            <p role="alert" className="flex items-start gap-1.5 text-[12px] text-[var(--status-danger-text)]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
              {error}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FieldWrapper id="fb-email" label="Admin Email">
              <TextInput
                id="fb-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@yourdomain.com"
                autoComplete="email"
              />
            </FieldWrapper>
            <FieldWrapper id="fb-pass" label="Password">
              <TextInput
                id="fb-pass"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                autoComplete="current-password"
              />
            </FieldWrapper>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11.5px] text-[var(--text-muted)]">
              Until signed in and `firestore.rules` are deployed, changes stay safely in local Demo Mode.
            </p>
            <Button type="submit" variant="primary" size="sm" loading={busy}>
              Sign In to Firestore
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
