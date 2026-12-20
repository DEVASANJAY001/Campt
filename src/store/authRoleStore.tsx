import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { getFirebaseServices, isFirebaseConfigured } from '../lib/firebase';
import type { UserAccount } from '../types/domain';

export type ResolvedRole = 'demo_admin' | 'admin' | 'client' | 'pending' | 'deactivated' | 'unauthenticated';

interface AuthRoleContextValue {
  ready: boolean;
  firebaseUser: User | null;
  account: UserAccount | null;
  role: ResolvedRole;
  clientId: string | null;
}

const AuthRoleContext = createContext<AuthRoleContextValue | null>(null);

export function AuthRoleProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!isFirebaseConfigured);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [role, setRole] = useState<ResolvedRole>(isFirebaseConfigured ? 'unauthenticated' : 'demo_admin');

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const { auth, db } = getFirebaseServices();
    if (!auth || !db) return;

    let unsubUserDoc: (() => void) | null = null;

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
      // Real-time watch on users/{uid}: deactivating a client locks them out immediately!
      unsubUserDoc = onSnapshot(
        doc(db, 'users', user.uid),
        (snap) => {
          if (!snap.exists()) {
            setAccount(null);
            setRole('pending');
            setReady(true);
            return;
          }
          const data = { ...(snap.data() as UserAccount), uid: snap.id };
          setAccount(data);
          if (data.role === 'admin') {
            setRole('admin');
          } else if (data.role === 'client') {
            if (!data.isActive || !data.clientId) {
              setRole('deactivated');
            } else {
              setRole('client');
            }
          } else {
            setRole('pending');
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
    <AuthRoleContext.Provider value={{ ready, firebaseUser, account, role, clientId }}>
      {children}
    </AuthRoleContext.Provider>
  );
}

export function useAuthRole() {
  const ctx = useContext(AuthRoleContext);
  if (!ctx) throw new Error('useAuthRole must be used inside AuthRoleProvider');
  return ctx;
}
