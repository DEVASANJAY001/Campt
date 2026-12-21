import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, writeBatch } from 'firebase/firestore';
import { getFirebaseServices, getSecondaryAuth } from '../lib/firebase';
import { stripUndefinedDeep } from '../lib/firestoreClean';
import {
  addLinkedClientId,
  canModifyAdminAccount,
  findAllClientsWithMappedEmail,
  findExistingUserByEmail,
  isValidEmail,
  normalizeEmail,
  removeLinkedClientId,
} from '../lib/authRules';
import type { AdminInvitation, Client, UserAccount } from '../types/domain';

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function randomTempPassword(): string {
  const arr = new Uint8Array(18);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(36)).join('').slice(0, 20) + 'A1!';
}

/**
 * Admin-only: maps a unique email to an existing client profile.
 * Scenario B: if a registered user with this email already exists in `users`,
 * links them immediately without creating any duplicate client profile.
 */
export async function mapClientEmail(params: {
  client: Client;
  email: string;
  allClients: Client[];
  allUsers: UserAccount[];
  performedBy: string;
}): Promise<{ mappedEmail: string; linkedUser?: UserAccount; siblingChannels: Client[] }> {
  const { db } = getFirebaseServices();
  if (!db) throw new Error('Firebase Firestore is not configured.');

  const normalized = normalizeEmail(params.email);
  if (!isValidEmail(normalized)) {
    throw new Error('Enter a valid email address.');
  }
  // Multi-channel support: allow mapping the same email across channels owned by one creator
  const siblingChannels = findAllClientsWithMappedEmail(params.allClients, normalized, params.client.id);

  const existingUser = findExistingUserByEmail(params.allUsers, normalized);
  if (existingUser && existingUser.role === 'admin') {
    throw new Error('This email belongs to an Admin account and cannot be mapped to a client workspace.');
  }

  const now = new Date().toISOString();
  const batch = writeBatch(db);
  const actId = uid('act');

  // If this channel was previously linked to a different user UID, remove ONLY this channel from the old UID
  if (params.client.linkedUid && (!existingUser || existingUser.uid !== params.client.linkedUid)) {
    const oldUser = params.allUsers.find((u) => u.uid === params.client.linkedUid);
    const nextOld = removeLinkedClientId(oldUser, params.client.id);
    batch.set(
      doc(db, 'users', params.client.linkedUid),
      nextOld.clientIds.length > 0
        ? { clientId: nextOld.clientId, clientIds: nextOld.clientIds, updatedAt: now }
        : { role: 'pending', clientId: '', clientIds: [], isActive: false, accountStatus: 'deactivated', updatedAt: now },
      { merge: true },
    );
  }

  if (existingUser) {
    const nextLinks = addLinkedClientId(existingUser, params.client.id);
    batch.set(
      doc(db, 'clients', params.client.id),
      stripUndefinedDeep({
        mappedEmail: normalized,
        linkedUid: existingUser.uid,
        mappingStatus: existingUser.emailVerified ? 'active' : 'registered',
        mappedAt: now,
        updatedAt: now,
      }),
      { merge: true },
    );
    batch.set(
      doc(db, 'users', existingUser.uid),
      stripUndefinedDeep({
        role: 'client',
        clientId: nextLinks.clientId,
        clientIds: nextLinks.clientIds,
        isActive: true,
        accountStatus: existingUser.emailVerified ? 'active' : 'registered',
        updatedAt: now,
      }),
      { merge: true },
    );
  } else {
    batch.set(
      doc(db, 'clients', params.client.id),
      stripUndefinedDeep({
        mappedEmail: normalized,
        linkedUid: '',
        mappingStatus: 'invited',
        mappedAt: now,
        updatedAt: now,
      }),
      { merge: true },
    );
  }

  batch.set(
    doc(db, 'activityLogs', actId),
    stripUndefinedDeep({
      id: actId,
      actorName: params.performedBy,
      action: existingUser ? 'Client email mapped & linked' : 'Client email mapped',
      entityType: 'client',
      entityId: params.client.id,
      entityLabel: params.client.channelName,
      details: existingUser
        ? `Mapped ${normalized} and linked account (${existingUser.uid})${siblingChannels.length > 0 ? ` — added to creator's ${siblingChannels.length + 1}-channel switcher.` : '.'}`
        : `Mapped ${normalized}. Waiting for client invitation/registration.`,
      createdAt: now,
    }),
  );

  await batch.commit();
  return { mappedEmail: normalized, linkedUser: existingUser, siblingChannels };
}

/**
 * Scenario A: creates a Firebase Auth user via a secondary app (never signs out admin),
 * sends a password setup/invitation email, and links `clients/{id}` <-> `users/{uid}`.
 * If an account with that email already exists, simply links & sends a password reset link.
 */
export async function sendClientEmailInvitation(params: {
  client: Client;
  email: string;
  displayName: string;
  allClients: Client[];
  allUsers: UserAccount[];
  performedBy: string;
}): Promise<{ userUid: string; wasExisting: boolean }> {
  const { auth, db } = getFirebaseServices();
  if (!auth || !db) throw new Error('Firebase is not configured.');

  const normalized = normalizeEmail(params.email);
  if (!isValidEmail(normalized)) throw new Error('Enter a valid email address.');

  const existingUser = findExistingUserByEmail(params.allUsers, normalized);
  if (existingUser && existingUser.role === 'admin') {
    throw new Error('This email belongs to an Admin account.');
  }

  const now = new Date().toISOString();
  let targetUid = existingUser?.uid ?? '';
  let wasExisting = Boolean(existingUser);

  if (existingUser) {
    await sendPasswordResetEmail(auth, normalized);
  } else {
    const secAuth = getSecondaryAuth();
    try {
      const cred = await createUserWithEmailAndPassword(secAuth, normalized, randomTempPassword());
      await updateProfile(cred.user, { displayName: params.displayName.trim() || params.client.name });
      await sendPasswordResetEmail(secAuth, normalized);
      await signOut(secAuth);
      targetUid = cred.user.uid;
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/email-already-in-use') {
        // Account exists in Auth (even if users/{uid} doc wasn't synced yet) — send reset email cleanly
        await sendPasswordResetEmail(auth, normalized);
        wasExisting = true;
      } else {
        throw err;
      }
    }
  }

  const batch = writeBatch(db);
  const actId = uid('act');

  if (targetUid) {
    const nextLinks = addLinkedClientId(existingUser, params.client.id);
    batch.set(
      doc(db, 'users', targetUid),
      stripUndefinedDeep({
        uid: targetUid,
        email: normalized,
        displayName: params.displayName.trim() || params.client.name,
        role: 'client',
        clientId: nextLinks.clientId,
        clientIds: nextLinks.clientIds,
        isActive: true,
        accountStatus: wasExisting ? 'registered' : 'invited',
        invitedAt: now,
        invitedBy: params.performedBy,
        createdAt: existingUser?.createdAt || now,
        updatedAt: now,
      }),
      { merge: true },
    );
    batch.set(
      doc(db, 'clients', params.client.id),
      stripUndefinedDeep({
        mappedEmail: normalized,
        linkedUid: targetUid,
        mappingStatus: wasExisting ? 'registered' : 'invited',
        mappedAt: now,
        updatedAt: now,
      }),
      { merge: true },
    );
  } else {
    batch.set(
      doc(db, 'clients', params.client.id),
      stripUndefinedDeep({
        mappedEmail: normalized,
        mappingStatus: 'invited',
        mappedAt: now,
        updatedAt: now,
      }),
      { merge: true },
    );
  }

  batch.set(
    doc(db, 'activityLogs', actId),
    stripUndefinedDeep({
      id: actId,
      actorName: params.performedBy,
      action: wasExisting ? 'Client invitation re-sent' : 'Client invitation sent',
      entityType: 'client',
      entityId: params.client.id,
      entityLabel: params.client.channelName,
      details: `Sent setup/reset email to ${normalized}.`,
      createdAt: now,
    }),
  );

  await batch.commit();
  return { userUid: targetUid, wasExisting };
}

export async function unlinkClientAccount(params: {
  client: Client;
  linkedUser?: UserAccount;
  performedBy: string;
}): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) throw new Error('Firebase Firestore is not configured.');

  const now = new Date().toISOString();
  const batch = writeBatch(db);
  const actId = uid('act');

  batch.set(
    doc(db, 'clients', params.client.id),
    stripUndefinedDeep({
      mappedEmail: '',
      linkedUid: '',
      mappingStatus: 'unmapped',
      updatedAt: now,
    }),
    { merge: true },
  );

  const uidToUnlink = params.linkedUser?.uid || params.client.linkedUid;
  if (uidToUnlink) {
    const remaining = removeLinkedClientId(params.linkedUser, params.client.id);
    batch.set(
      doc(db, 'users', uidToUnlink),
      remaining.clientIds.length > 0
        ? { clientId: remaining.clientId, clientIds: remaining.clientIds, updatedAt: now }
        : { role: 'pending', clientId: '', clientIds: [], isActive: false, accountStatus: 'deactivated', updatedAt: now },
      { merge: true },
    );
  }

  batch.set(
    doc(db, 'activityLogs', actId),
    stripUndefinedDeep({
      id: actId,
      actorName: params.performedBy,
      action: 'Client account unlinked',
      entityType: 'client',
      entityId: params.client.id,
      entityLabel: params.client.channelName,
      details: 'Removed email mapping and reverted linked portal account to pending.',
      createdAt: now,
    }),
  );

  await batch.commit();
}

/**
 * Multi-admin management: authorised admin creates & invites a new admin account
 * using a secondary Firebase App instance (never signs out the active admin).
 */
export async function createAdminAccountInvite(params: {
  name: string;
  email: string;
  existingUsers: UserAccount[];
  existingInvites: AdminInvitation[];
  performedByUid: string;
  performedByEmail: string;
}): Promise<AdminInvitation> {
  const { auth, db } = getFirebaseServices();
  if (!auth || !db) throw new Error('Firebase is not configured.');

  const normalized = normalizeEmail(params.email);
  const displayName = params.name.trim();
  if (!displayName) throw new Error('Enter the new admin’s full name.');
  if (!isValidEmail(normalized)) throw new Error('Enter a valid email address.');

  const existingUser = findExistingUserByEmail(params.existingUsers, normalized);
  if (existingUser?.role === 'admin' && existingUser.isActive !== false) {
    throw new Error('An active admin account with this email already exists.');
  }
  if (existingUser?.role === 'client') {
    throw new Error('This email is currently linked to a client workspace. Unlink it first.');
  }

  const nowDate = new Date();
  const now = nowDate.toISOString();
  const expiresAt = new Date(nowDate.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const invId = uid('adinv');
  let targetUid = existingUser?.uid ?? '';

  if (existingUser) {
    await sendPasswordResetEmail(auth, normalized);
  } else {
    const secAuth = getSecondaryAuth();
    try {
      const cred = await createUserWithEmailAndPassword(secAuth, normalized, randomTempPassword());
      await updateProfile(cred.user, { displayName });
      await sendPasswordResetEmail(secAuth, normalized);
      await signOut(secAuth);
      targetUid = cred.user.uid;
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/email-already-in-use') {
        await sendPasswordResetEmail(auth, normalized);
      } else {
        throw err;
      }
    }
  }

  const invite: AdminInvitation = {
    id: invId,
    name: displayName,
    email: normalized,
    status: targetUid && existingUser ? 'accepted' : 'invited',
    invitedByUid: params.performedByUid,
    invitedByEmail: params.performedByEmail,
    createdAt: now,
    expiresAt,
    acceptedAt: targetUid && existingUser ? now : undefined,
  };

  const batch = writeBatch(db);
  const actId = uid('act');
  batch.set(doc(db, 'adminInvitations', invId), stripUndefinedDeep(invite));

  if (targetUid) {
    batch.set(
      doc(db, 'users', targetUid),
      stripUndefinedDeep({
        uid: targetUid,
        email: normalized,
        displayName,
        role: 'admin',
        clientId: '',
        isActive: true,
        isPrimaryAdmin: false,
        accountStatus: existingUser ? 'active' : 'invited',
        invitedAt: now,
        invitedBy: params.performedByEmail,
        createdAt: existingUser?.createdAt || now,
        updatedAt: now,
      }),
      { merge: true },
    );
  }

  batch.set(
    doc(db, 'activityLogs', actId),
    stripUndefinedDeep({
      id: actId,
      actorName: params.performedByEmail,
      action: 'Admin account invited',
      entityType: 'settings',
      entityId: invId,
      entityLabel: displayName,
      details: `Invited ${normalized} with Admin role and sent password setup email.`,
      createdAt: now,
    }),
  );

  await batch.commit();
  return invite;
}

export async function setAdminActiveStatus(params: {
  target: UserAccount;
  isActive: boolean;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  const guard = canModifyAdminAccount(params.target, params.actorUid);
  if (!guard.allowed) throw new Error(guard.reason);

  const { db } = getFirebaseServices();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  const now = new Date().toISOString();
  const actId = uid('act');

  const batch = writeBatch(db);
  batch.set(
    doc(db, 'users', params.target.uid),
    {
      isActive: params.isActive,
      accountStatus: params.isActive ? 'active' : 'deactivated',
      updatedAt: now,
    },
    { merge: true },
  );
  batch.set(
    doc(db, 'activityLogs', actId),
    stripUndefinedDeep({
      id: actId,
      actorName: params.actorEmail,
      action: params.isActive ? 'Admin account activated' : 'Admin account deactivated',
      entityType: 'settings',
      entityId: params.target.uid,
      entityLabel: params.target.email,
      details: params.isActive ? 'Restored administrative access.' : 'Revoked administrative access immediately.',
      createdAt: now,
    }),
  );
  await batch.commit();
}

export async function removeAdminAccess(params: {
  target: UserAccount;
  actorUid: string;
  actorEmail: string;
}): Promise<void> {
  const guard = canModifyAdminAccount(params.target, params.actorUid);
  if (!guard.allowed) throw new Error(guard.reason);

  const { db } = getFirebaseServices();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  const now = new Date().toISOString();
  const actId = uid('act');

  const batch = writeBatch(db);
  batch.set(
    doc(db, 'users', params.target.uid),
    {
      role: 'pending',
      clientId: '',
      isActive: false,
      accountStatus: 'deactivated',
      updatedAt: now,
    },
    { merge: true },
  );
  batch.set(
    doc(db, 'activityLogs', actId),
    stripUndefinedDeep({
      id: actId,
      actorName: params.actorEmail,
      action: 'Admin access removed',
      entityType: 'settings',
      entityId: params.target.uid,
      entityLabel: params.target.email,
      details: 'Removed admin role and moved account to deactivated/pending.',
      createdAt: now,
    }),
  );
  await batch.commit();
}

export async function revokeAdminInvitation(params: {
  invite: AdminInvitation;
  actorEmail: string;
}): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  const now = new Date().toISOString();
  const actId = uid('act');

  const batch = writeBatch(db);
  batch.set(
    doc(db, 'adminInvitations', params.invite.id),
    { status: 'revoked', revokedAt: now },
    { merge: true },
  );
  batch.set(
    doc(db, 'activityLogs', actId),
    stripUndefinedDeep({
      id: actId,
      actorName: params.actorEmail,
      action: 'Admin invitation revoked',
      entityType: 'settings',
      entityId: params.invite.id,
      entityLabel: params.invite.email,
      details: 'Revoked pending admin invitation.',
      createdAt: now,
    }),
  );
  await batch.commit();
}
