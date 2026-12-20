import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { getRedirectResult, onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { getFirebaseServices, isFirebaseConfigured } from '../lib/firebase';
import { normalizeEmail, type AppResolvedRole } from '../lib/authRules';
import type { UserAccount } from '../types/domain';

export type ResolvedRole = AppResolvedRole;

interface AuthRoleContextValue {
  ready: boolean;
  firebaseUser: User | null;
  account: UserAccount | null;
  role: ResolvedRole;
  clientId: string | null;
  refreshAccount: () => Promise<void>;
}

const AuthRoleContext = createContext<AuthRoleContextValue | null>(null);

export function AuthRoleProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!isFirebaseConfigured);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [role, setRole] = useState<ResolvedRole>(isFirebaseConfigured ? 'unauthenticated' : 'demo_admin');

  const refreshAccount = useCallback(async () => {
    const { auth } = getFirebaseServices();
    if (!auth?.currentUser) return;
    await auth.currentUser.reload().catch(() => {});
    await auth.currentUser.getIdToken(true).catch(() => {});
    setFirebaseUser(auth.currentUser);
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const { auth, db } = getFirebaseServices();
    if (!auth || !db) return;

    let unsubUserDoc: (() => void) | null = null;
    let lastLoginRecordedForUid: string | null = null;

    // Handle returning redirect-based Google Sign-In (e.g., popup-blocked mobile browsers)
    void getRedirectResult(auth)
      .then(async (res) => {
        if (!res?.user) return;
        const userRef = doc(db, 'users', res.user.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          const email = normalizeEmail(res.user.email || '');
          const now = new Date().toISOString();
          await setDoc(userRef, {
            uid: res.user.uid,
            email,
            displayName: res.user.displayName?.trim() || email || 'User',
            role: 'pending',
            clientId: '',
            isActive: false,
            isPrimaryAdmin: false,
            accountStatus: 'registered',
            emailVerified: res.user.emailVerified,
            lastLoginAt: now,
            createdAt: now,
            updatedAt: now,
          });
        }
      })
      .catch(() => {});

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (unsubUserDoc) {
        unsubUserDoc();
        unsubUserDoc = null;
      }

      setFirebaseUser(user);
      if (!user) {
        setAccount(null);
        setRole('unauthenticated');
        setReady(true);
        return;
      }

      setReady(false);
      // Real-time watch on users/{uid}: mapping a pending client OR revoking an admin takes effect instantly!
      unsubUserDoc = onSnapshot(
        doc(db, 'users', user.uid),
        (snap) => {
          if (!snap.exists()) {
            setAccount(null);
            setRole('pending');
            setReady(true);
            return;
          }
          // Record lastLoginAt & emailVerified ONLY via updateDoc on an existing doc
          // so we never race ahead of sign-up/Google Sign-In and create a partial doc.
          if (lastLoginRecordedForUid !== user.uid) {
            lastLoginRecordedForUid = user.uid;
            void updateDoc(doc(db, 'users', user.uid), {
              lastLoginAt: new Date().toISOString(),
              emailVerified: user.emailVerified,
              updatedAt: new Date().toISOString(),
            }).catch(() => {});
          }
          const data = { ...(snap.data() as UserAccount), uid: snap.id };
          setAccount(data);
          if (data.role === 'admin') {
            setRole(data.isActive === false ? 'deactivated' : 'admin');
          } else if (data.role === 'client') {
            if (data.isActive === false || !data.clientId) {
              setRole('deactivated');
            } else {
              setRole('client');
            }
          } else {
            setRole(data.accountStatus === 'deactivated' ? 'deactivated' : 'pending');
          }
          setReady(true);
        },
        () => {
          setAccount(null);
          setRole('pending');
          setReady(true);
        },
      );
    });

    return () => {
      unsubAuth();
      if (unsubUserDoc) unsubUserDoc();
    };
  }, []);

  const clientId = role === 'client' ? account?.clientId ?? null : null;

  return (
    <AuthRoleContext.Provider value={{ ready, firebaseUser, account, role, clientId, refreshAccount }}>
      {children}
    </AuthRoleContext.Provider>
  );
}

export function useAuthRole() {
  const ctx = useContext(AuthRoleContext);
  if (!ctx) throw new Error('useAuthRole must be used inside AuthRoleProvider');
  return ctx;
}
