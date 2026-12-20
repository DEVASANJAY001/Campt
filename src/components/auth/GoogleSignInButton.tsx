import { useState } from 'react';
import { GoogleAuthProvider, signInWithPopup, signInWithRedirect } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { getFirebaseServices } from '../../lib/firebase';
import { normalizeEmail } from '../../lib/authRules';
import { Button } from '../ui/Button';

interface Props {
  label?: string;
  onError: (message: string | null) => void;
  disabled?: boolean;
}

/**
 * Latest Firebase Auth Google Sign-In (modular SDK, zero secrets in frontend).
 * Uses `prompt: 'select_account'` so multi-account admins/clients pick the right
 * Google identity explicitly. New users start strictly as `role: 'pending'`.
 */
export function GoogleSignInButton({ label = 'Continue with Google', onError, disabled }: Props) {
  const [busy, setBusy] = useState(false);

  const handleGoogle = async () => {
    const { auth, db } = getFirebaseServices();
    if (!auth || !db) {
      onError('Firebase is not initialized.');
      return;
    }

    setBusy(true);
    onError(null);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      const cred = await signInWithPopup(auth, provider);
      const user = cred.user;
      const email = normalizeEmail(user.email || '');
      const now = new Date().toISOString();

      // Only create a pending profile if this UID has no users/{uid} document yet.
      // Existing admin or mapped client docs are NEVER overwritten.
      const userRef = doc(db, 'users', user.uid);
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        await setDoc(userRef, {
          uid: user.uid,
          email,
          displayName: user.displayName?.trim() || email || 'User',
          role: 'pending',
          clientId: '',
          isActive: false,
          isPrimaryAdmin: false,
          accountStatus: 'registered',
          emailVerified: user.emailVerified,
          lastLoginAt: now,
          createdAt: now,
          updatedAt: now,
        });
      }
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-blocked') {
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirErr) {
          onError(redirErr instanceof Error ? redirErr.message : 'Google sign-in redirect failed.');
        }
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        // User closed popup — ignore quietly
      } else if (code === 'auth/account-exists-with-different-credential') {
        onError('An account with this email already exists using email & password. Please sign in with your password instead.');
      } else if (code === 'auth/operation-not-allowed') {
        onError('Google Sign-In is disabled in Firebase Console → Authentication → Sign-in method → Google.');
      } else if (code === 'auth/unauthorized-domain') {
        onError('This domain is not authorised for Google Sign-In. Add it in Firebase Console → Authentication → Settings → Authorised domains.');
      } else {
        onError(err instanceof Error ? err.message : 'Google sign-in failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      type="button"
      variant="secondary"
      className="w-full justify-center gap-2.5"
      loading={busy}
      disabled={disabled || busy}
      onClick={() => void handleGoogle()}
    >
      {!busy && (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.49 12.27c0-.82-.07-1.64-.22-2.43H12v4.6h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.79Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3a7.21 7.21 0 0 1-10.74-3.79H1.32v3.1A12 12 0 0 0 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.32 14.3a7.22 7.22 0 0 1 0-4.6V6.6H1.32a12 12 0 0 0 0 10.8l4-3.1Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.32 6.6l4 3.1A7.18 7.18 0 0 1 12 4.77Z"
          />
        </svg>
      )}
      {label}
    </Button>
  );
}
