import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getRedirectResult, onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { getFirebaseServices, isFirebaseConfigured } from '../lib/firebase';
import { getLinkedClientIds, normalizeEmail, type AppResolvedRole } from '../lib/authRules';
import type { UserAccount } from '../types/domain';

export type ResolvedRole = AppResolvedRole;

const ACTIVE_CLIENT_KEY = 'framebill_active_client_id_v1';

interface AuthRoleContextValue {
  ready: boolean;
  firebaseUser: User | null;
  account: UserAccount | null;
  role: ResolvedRole;
  /** Currently selected channel's clientId (always validated against linkedClientIds). */
  clientId: string | null;
  /** All client/channel IDs linked to this authenticated user. */
  linkedClientIds: string[];
  setActiveClientId: (nextClientId: string) => void;
  refreshAccount: () => Promise<void>;
}

const AuthRoleContext = createContext<AuthRoleContextValue | null>(null);

export function AuthRoleProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!isFirebaseConfigured);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [role, setRole] = useState<ResolvedRole>(isFirebaseConfigured ? 'unauthenticated' : 'demo_admin');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(ACTIVE_CLIENT_KEY);
    } catch {
      return null;
    }
  });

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
            clientIds: [],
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
            const linked = getLinkedClientIds(data);
            if (data.isActive === false || linked.length === 0) {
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

  const linkedClientIds = useMemo(
    () => (role === 'client' ? getLinkedClientIds(account) : []),
    [role, account],
  );

  // Never allow selecting a channel ID that isn't inside this user's linkedClientIds
  const clientId = useMemo(() => {
    if (role !== 'client' || linkedClientIds.length === 0) return null;
    if (selectedClientId && linkedClientIds.includes(selectedClientId)) return selectedClientId;
    return linkedClientIds[0];
  }, [role, linkedClientIds, selectedClientId]);

  const setActiveClientId = useCallback(
    (nextClientId: string) => {
      if (!linkedClientIds.includes(nextClientId)) return;
      setSelectedClientId(nextClientId);
      try {
        window.localStorage.setItem(ACTIVE_CLIENT_KEY, nextClientId);
      } catch {
        // ignore storage restrictions
      }
    },
    [linkedClientIds],
  );

  return (
    <AuthRoleContext.Provider
      value={{
        ready,
        firebaseUser,
        account,
        role,
        clientId,
        linkedClientIds,
        setActiveClientId,
        refreshAccount,
      }}
    >
      {children}
    </AuthRoleContext.Provider>
  );
}

export function useAuthRole() {
  const ctx = useContext(AuthRoleContext);
  if (!ctx) throw new Error('useAuthRole must be used inside AuthRoleProvider');
  return ctx;
}
