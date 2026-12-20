import { initializeApp } from 'firebase-admin/app';
import { getAuth, type UserRecord } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall, type CallableRequest } from 'firebase-functions/v2/https';

initializeApp();
const db = getFirestore();
const authAdmin = getAuth();

function norm(email: string): string {
  return String(email || '').trim().toLowerCase();
}

async function assertActiveAdmin(request: CallableRequest<unknown>): Promise<{ uid: string; email: string }> {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  const uid = request.auth.uid;
  const snap = await db.collection('users').doc(uid).get();
  const claimRole = request.auth.token.role;
  const docData = snap.exists ? snap.data() : undefined;
  const isActiveAdmin =
    (claimRole === 'admin' && (!docData || docData.isActive !== false)) ||
    (docData?.role === 'admin' && docData?.isActive !== false);

  if (!isActiveAdmin) {
    throw new HttpsError('permission-denied', 'Authorised admin access required.');
  }
  return { uid, email: request.auth.token.email || String(docData?.email || uid) };
}

/**
 * Resolves the signed-in user's role & automatically links Scenarios A/B
 * using trusted Firebase Admin SDK custom claims.
 * Requires a verified email before auto-linking a pending client or admin invite.
 */
export const resolveMyRoleAndLink = onCall(async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
  const uid = request.auth.uid;
  const userRec = await authAdmin.getUser(uid);
  const email = norm(userRec.email || '');
  const now = new Date().toISOString();

  const userRef = db.collection('users').doc(uid);
  const userSnap = await userRef.get();
  const existing = userSnap.exists ? userSnap.data() : undefined;

  // Already active admin
  if (existing?.role === 'admin') {
    if (existing.isActive === false) {
      await authAdmin.setCustomUserClaims(uid, { role: 'deactivated' });
      return { role: 'deactivated' };
    }
    await authAdmin.setCustomUserClaims(uid, {
      role: 'admin',
      isPrimaryAdmin: Boolean(existing.isPrimaryAdmin),
    });
    await userRef.set({ lastLoginAt: now, emailVerified: userRec.emailVerified, updatedAt: now }, { merge: true });
    return { role: 'admin', isPrimaryAdmin: Boolean(existing.isPrimaryAdmin) };
  }

  // Already linked active client
  if (existing?.role === 'client' && existing.clientId) {
    if (existing.isActive === false) {
      await authAdmin.setCustomUserClaims(uid, { role: 'deactivated' });
      return { role: 'deactivated' };
    }
    await authAdmin.setCustomUserClaims(uid, { role: 'client', clientId: existing.clientId });
    await userRef.set({ lastLoginAt: now, emailVerified: userRec.emailVerified, accountStatus: 'active', updatedAt: now }, { merge: true });
    await db.collection('clients').doc(existing.clientId).set({ mappingStatus: 'active', updatedAt: now }, { merge: true });
    return { role: 'client', clientId: existing.clientId };
  }

  // Auto-link requires verified email to prevent pre-registration hijacking
  if (!userRec.emailVerified || !email) {
    await userRef.set(
      { uid, email, displayName: userRec.displayName || email, role: 'pending', clientId: '', isActive: false, emailVerified: userRec.emailVerified, lastLoginAt: now, updatedAt: now },
      { merge: true },
    );
    return { role: 'pending', emailVerified: false };
  }

  // 1. Check pending admin invitation
  const invSnap = await db.collection('adminInvitations').where('email', '==', email).where('status', '==', 'invited').limit(1).get();
  if (!invSnap.empty) {
    const invDoc = invSnap.docs[0];
    const invData = invDoc.data();
    const expired = new Date(invData.expiresAt).getTime() < Date.now();
    if (!expired) {
      const batch = db.batch();
      batch.set(userRef, {
        uid, email, displayName: invData.name || userRec.displayName || email,
        role: 'admin', isActive: true, isPrimaryAdmin: false, accountStatus: 'active',
        emailVerified: true, lastLoginAt: now, createdAt: existing?.createdAt || now, updatedAt: now,
      }, { merge: true });
      batch.set(invDoc.ref, { status: 'accepted', acceptedAt: now }, { merge: true });
      await batch.commit();
      await authAdmin.setCustomUserClaims(uid, { role: 'admin', isPrimaryAdmin: false });
      return { role: 'admin' };
    }
  }

  // 2. Check mapped client email (Scenarios A & B)
  const cliSnap = await db.collection('clients').where('mappedEmail', '==', email).limit(1).get();
  if (!cliSnap.empty) {
    const cliDoc = cliSnap.docs[0];
    const batch = db.batch();
    batch.set(userRef, {
      uid, email, displayName: userRec.displayName || cliDoc.data().name || email,
      role: 'client', clientId: cliDoc.id, isActive: true, accountStatus: 'active',
      emailVerified: true, lastLoginAt: now, createdAt: existing?.createdAt || now, updatedAt: now,
    }, { merge: true });
    batch.set(cliDoc.ref, { linkedUid: uid, mappingStatus: 'active', updatedAt: now }, { merge: true });
    await batch.commit();
    await authAdmin.setCustomUserClaims(uid, { role: 'client', clientId: cliDoc.id });
    return { role: 'client', clientId: cliDoc.id };
  }

  await userRef.set({ uid, email, role: 'pending', clientId: '', isActive: false, emailVerified: true, lastLoginAt: now, updatedAt: now }, { merge: true });
  return { role: 'pending' };
});

/**
 * Admin-only: maps a unique email to an existing client profile and links an
 * existing Firebase Auth account automatically if one already exists (Scenario B).
 */
export const mapClientEmail = onCall<{ clientId: string; email: string }>(async (request) => {
  const actor = await assertActiveAdmin(request);
  const clientId = String(request.data?.clientId || '').trim();
  const email = norm(request.data?.email || '');
  if (!clientId || !email) throw new HttpsError('invalid-argument', 'clientId and email are required.');

  const dupSnap = await db.collection('clients').where('mappedEmail', '==', email).get();
  const clash = dupSnap.docs.find((d) => d.id !== clientId);
  if (clash) {
    throw new HttpsError('already-exists', `This email is already mapped to "${clash.data().channelName}".`);
  }

  const now = new Date().toISOString();
  let matchedUser: UserRecord | null = null;
  try {
    matchedUser = await authAdmin.getUserByEmail(email);
  } catch {
    matchedUser = null;
  }

  const batch = db.batch();
  const cliRef = db.collection('clients').doc(clientId);
  if (matchedUser) {
    batch.set(cliRef, { mappedEmail: email, linkedUid: matchedUser.uid, mappingStatus: 'active', mappedAt: now, updatedAt: now }, { merge: true });
    batch.set(db.collection('users').doc(matchedUser.uid), {
      uid: matchedUser.uid, email, displayName: matchedUser.displayName || email,
      role: 'client', clientId, isActive: true, accountStatus: 'active', updatedAt: now,
    }, { merge: true });
    await authAdmin.setCustomUserClaims(matchedUser.uid, { role: 'client', clientId });
  } else {
    batch.set(cliRef, { mappedEmail: email, mappingStatus: 'invited', mappedAt: now, updatedAt: now }, { merge: true });
  }
  batch.set(db.collection('activityLogs').doc(`act-${Date.now().toString(36)}`), {
    id: `act-${Date.now().toString(36)}`,
    actorName: actor.email,
    action: 'Client email mapped',
    entityType: 'client',
    entityId: clientId,
    entityLabel: email,
    details: matchedUser ? 'Auto-linked to existing Firebase Auth account.' : 'Awaiting client registration.',
    createdAt: now,
  });
  await batch.commit();
  return { linked: Boolean(matchedUser), linkedUid: matchedUser?.uid || null };
});

export const unlinkClientAccount = onCall<{ clientId: string }>(async (request) => {
  await assertActiveAdmin(request);
  const clientId = String(request.data?.clientId || '').trim();
  if (!clientId) throw new HttpsError('invalid-argument', 'clientId is required.');

  const cliRef = db.collection('clients').doc(clientId);
  const cliSnap = await cliRef.get();
  if (!cliSnap.exists) throw new HttpsError('not-found', 'Client not found.');

  const linkedUid = cliSnap.data()?.linkedUid;
  const now = new Date().toISOString();
  const batch = db.batch();
  batch.set(cliRef, { linkedUid: '', mappingStatus: 'unmapped', updatedAt: now }, { merge: true });
  if (linkedUid) {
    batch.set(db.collection('users').doc(linkedUid), { role: 'pending', clientId: '', isActive: false, accountStatus: 'deactivated', updatedAt: now }, { merge: true });
    await authAdmin.setCustomUserClaims(linkedUid, { role: 'pending' });
  }
  await batch.commit();
  return { ok: true };
});

export const createAdminInvite = onCall<{ name: string; email: string }>(async (request) => {
  const actor = await assertActiveAdmin(request);
  const name = String(request.data?.name || '').trim();
  const email = norm(request.data?.email || '');
  if (!name || !email) throw new HttpsError('invalid-argument', 'Name and email are required.');

  const existing = await db.collection('users').where('email', '==', email).where('role', '==', 'admin').limit(1).get();
  if (!existing.empty) throw new HttpsError('already-exists', 'An admin account with this email already exists.');

  const now = new Date();
  const invId = `adinv-${Date.now().toString(36)}`;
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

  await db.collection('adminInvitations').doc(invId).set({
    id: invId, name, email, status: 'invited',
    invitedByUid: actor.uid, invitedByEmail: actor.email,
    createdAt: now.toISOString(), expiresAt,
  });
  return { id: invId, expiresAt };
});

export const setAdminAccountStatus = onCall<{ targetUid: string; isActive: boolean }>(async (request) => {
  const actor = await assertActiveAdmin(request);
  const targetUid = String(request.data?.targetUid || '').trim();
  const isActive = Boolean(request.data?.isActive);
  if (!targetUid) throw new HttpsError('invalid-argument', 'targetUid is required.');
  if (targetUid === actor.uid) throw new HttpsError('failed-precondition', 'You cannot modify your own admin access.');

  const ref = db.collection('users').doc(targetUid);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Admin account not found.');
  if (snap.data()?.isPrimaryAdmin) throw new HttpsError('permission-denied', 'Primary admin is protected.');

  const now = new Date().toISOString();
  await ref.set({ isActive, accountStatus: isActive ? 'active' : 'deactivated', updatedAt: now }, { merge: true });
  await authAdmin.setCustomUserClaims(targetUid, isActive ? { role: 'admin', isPrimaryAdmin: false } : { role: 'deactivated' });
  return { ok: true };
});

export const removeAdminAccess = onCall<{ targetUid: string }>(async (request) => {
  const actor = await assertActiveAdmin(request);
  const targetUid = String(request.data?.targetUid || '').trim();
  if (!targetUid) throw new HttpsError('invalid-argument', 'targetUid is required.');
  if (targetUid === actor.uid) throw new HttpsError('failed-precondition', 'You cannot remove your own admin access.');

  const ref = db.collection('users').doc(targetUid);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Admin account not found.');
  if (snap.data()?.isPrimaryAdmin) throw new HttpsError('permission-denied', 'Primary admin is protected.');

  const now = new Date().toISOString();
  await ref.set({ role: 'pending', isActive: false, accountStatus: 'deactivated', updatedAt: now }, { merge: true });
  await authAdmin.setCustomUserClaims(targetUid, { role: 'pending' });
  return { ok: true };
});
