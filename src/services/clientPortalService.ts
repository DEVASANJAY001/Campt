import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, writeBatch } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { getFirebaseServices, getSecondaryAuth } from '../lib/firebase';
import { stripUndefinedDeep } from '../lib/firestoreClean';
import { sanitizeClientProfilePatch, validateFootageFile } from '../lib/portalRules';
import { todayISO } from '../lib/dates';
import type {
  Client,
  ClientNotification,
  PaymentKind,
  PaymentMethod,
  ScheduleChangeRequest,
  UserAccount,
  Video,
} from '../types/domain';

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function randomTempPassword(): string {
  const arr = new Uint8Array(18);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(36)).join('').slice(0, 20) + 'A1!';
}

/**
 * Admin-only: creates a Firebase Auth account for a client using a secondary
 * app instance (never signs out the active admin!), sends an activation/password
 * reset email, and links users/{uid} -> client.id in Firestore.
 */
export async function inviteClientPortalAccount(params: {
  client: Client;
  email: string;
  displayName: string;
  performedBy: string;
}): Promise<UserAccount> {
  const { db } = getFirebaseServices();
  if (!db) throw new Error('Firebase Firestore is not configured.');

  const secAuth = getSecondaryAuth();
  const normalizedEmail = params.email.trim().toLowerCase();
  const tempPassword = randomTempPassword();

  const cred = await createUserWithEmailAndPassword(secAuth, normalizedEmail, tempPassword);
  await updateProfile(cred.user, { displayName: params.displayName.trim() });
  await sendPasswordResetEmail(secAuth, normalizedEmail);
  await signOut(secAuth);

  const now = new Date().toISOString();
  const account: UserAccount = {
    uid: cred.user.uid,
    email: normalizedEmail,
    displayName: params.displayName.trim(),
    role: 'client',
    clientId: params.client.id,
    isActive: true,
    invitedAt: now,
    createdAt: now,
    updatedAt: now,
  };

  const batch = writeBatch(db);
  const actId = uid('act');
  batch.set(doc(db, 'users', account.uid), stripUndefinedDeep(account));
  batch.set(
    doc(db, 'activityLogs', actId),
    stripUndefinedDeep({
      id: actId,
      actorName: params.performedBy,
      action: 'Client portal account created',
      entityType: 'client',
      entityId: params.client.id,
      entityLabel: params.client.channelName,
      details: `Linked ${normalizedEmail} and sent activation password link.`,
      createdAt: now,
    }),
  );
  await batch.commit();
  return account;
}

export async function resendClientPortalInvite(email: string): Promise<void> {
  const { auth } = getFirebaseServices();
  if (!auth) throw new Error('Firebase Auth is not configured.');
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
}

export async function setClientPortalAccessActive(params: {
  userUid: string;
  isActive: boolean;
  clientId: string;
  channelName: string;
  performedBy: string;
}): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  const now = new Date().toISOString();

  const batch = writeBatch(db);
  const actId = uid('act');
  batch.set(doc(db, 'users', params.userUid), { isActive: params.isActive, updatedAt: now }, { merge: true });
  batch.set(
    doc(db, 'activityLogs', actId),
    stripUndefinedDeep({
      id: actId,
      actorName: params.performedBy,
      action: params.isActive ? 'Portal access activated' : 'Portal access deactivated',
      entityType: 'client',
      entityId: params.clientId,
      entityLabel: params.channelName,
      details: params.isActive ? 'Client can sign in to portal.' : 'Client access revoked immediately.',
      createdAt: now,
    }),
  );
  await batch.commit();
}

export async function pushClientNotification(params: {
  clientId: string;
  type: ClientNotification['type'];
  title: string;
  message: string;
  linkPath: string;
}): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;
  const id = uid('notif');
  const now = new Date().toISOString();
  const notif: ClientNotification = {
    id,
    clientId: params.clientId,
    type: params.type,
    title: params.title,
    message: params.message,
    linkPath: params.linkPath,
    isRead: false,
    createdAt: now,
  };
  const batch = writeBatch(db);
  batch.set(doc(db, 'notifications', id), stripUndefinedDeep(notif));
  await batch.commit();
}

export function uploadClientFootageFile(params: {
  clientId: string;
  file: File;
  onProgress: (percent: number) => void;
}): Promise<string> {
  const check = validateFootageFile(params.file);
  if (!check.ok) return Promise.reject(new Error(check.error));

  const { storage } = getFirebaseServices();
  if (!storage) return Promise.reject(new Error('Firebase Storage is not configured.'));

  const safeName = `${Date.now()}-${params.file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const storageRef = ref(storage, `client-footage/${params.clientId}/${safeName}`);
  const task = uploadBytesResumable(storageRef, params.file, { contentType: params.file.type });

  return new Promise((resolve, reject) => {
    task.on(
      'state_changed',
      (snap) => {
        const pct = snap.totalBytes > 0 ? Math.round((snap.bytesTransferred / snap.totalBytes) * 100) : 0;
        params.onProgress(pct);
      },
      (err) => reject(err),
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      },
    );
  });
}

export async function submitClientFootage(params: {
  clientId: string;
  clientEmail: string;
  title: string;
  description: string;
  deadline: string;
  referenceUrl?: string;
  rawFootageUrl?: string;
}): Promise<Video> {
  const { db } = getFirebaseServices();
  if (!db) throw new Error('Firebase Firestore is not configured.');

  const now = new Date().toISOString();
  const id = uid('vid');
  // Strictly matches firestore.rules client-create whitelist
  const video: Video = {
    id,
    clientId: params.clientId,
    title: params.title.trim(),
    description: params.description.trim(),
    receivedDate: todayISO(),
    assignedEditor: 'Unassigned',
    deadline: params.deadline,
    durationMinutes: 7,
    editingRatePaise: 0, // Admin assigns/snapshots actual rate during review
    status: 'received',
    billableEligibility: 'not_reviewed',
    billingStatus: 'unbilled',
    revisionCount: 0,
    maxRevisions: 2,
    rawFootageUrl: params.rawFootageUrl?.trim() || undefined,
    referenceUrl: params.referenceUrl?.trim() || undefined,
    internalNotes: '',
    submittedByClient: true,
    createdAt: now,
    updatedAt: now,
  };

  const batch = writeBatch(db);
  const notifId = uid('notif');
  const actId = uid('act');
  const vlogId = uid('vlog');
  batch.set(doc(db, 'videos', id), stripUndefinedDeep(video));
  batch.set(
    doc(db, 'notifications', notifId),
    stripUndefinedDeep({
      id: notifId,
      clientId: params.clientId,
      type: 'video_submitted',
      title: 'Footage submitted',
      message: `"${video.title}" has been received by our studio team.`,
      linkPath: `/portal/videos/${id}`,
      isRead: false,
      createdAt: now,
    }),
  );
  batch.set(
    doc(db, 'activityLogs', actId),
    stripUndefinedDeep({
      id: actId,
      actorName: params.clientEmail,
      action: 'Client submitted footage',
      entityType: 'video',
      entityId: id,
      entityLabel: video.title,
      details: `Submitted via Client Portal (deadline: ${video.deadline}).`,
      createdAt: now,
    }),
  );
  batch.set(
    doc(db, 'videoActivityLogs', vlogId),
    stripUndefinedDeep({
      id: vlogId,
      videoId: id,
      action: 'video_created',
      previousValue: '—',
      newValue: 'Received (Client submission)',
      performedBy: params.clientEmail,
      timestamp: now,
    }),
  );
  await batch.commit();
  return video;
}

export async function approveVideoAsClient(params: {
  video: Video;
  userEmail: string;
}): Promise<void> {
  if (params.video.status !== 'awaiting_approval') {
    throw new Error('Only videos awaiting approval can be approved.');
  }
  const { db } = getFirebaseServices();
  if (!db) throw new Error('Firebase Firestore is not configured.');

  const now = new Date().toISOString();
  const actId = uid('act');
  const vlogId = uid('vlog');
  const batch = writeBatch(db);
  // Only modifies the 4 fields permitted by firestore.rules
  batch.set(
    doc(db, 'videos', params.video.id),
    { status: 'approved', approvedAt: now, approvedBy: params.userEmail, updatedAt: now },
    { merge: true },
  );
  batch.set(
    doc(db, 'activityLogs', actId),
    stripUndefinedDeep({
      id: actId,
      actorName: params.userEmail,
      action: 'Client approved video',
      entityType: 'video',
      entityId: params.video.id,
      entityLabel: params.video.title,
      details: 'Approved via Client Portal. Ready for upload scheduling.',
      createdAt: now,
    }),
  );
  batch.set(
    doc(db, 'videoActivityLogs', vlogId),
    stripUndefinedDeep({
      id: vlogId,
      videoId: params.video.id,
      action: 'status_changed',
      previousValue: 'Awaiting Approval',
      newValue: 'Approved (Client)',
      performedBy: params.userEmail,
      timestamp: now,
    }),
  );
  await batch.commit();
}

export async function requestRevisionAsClient(params: {
  video: Video;
  userUid: string;
  userEmail: string;
  summary: string;
}): Promise<void> {
  if (params.video.status !== 'awaiting_approval') {
    throw new Error('Revisions can only be requested for videos awaiting approval.');
  }
  if (!params.summary.trim()) {
    throw new Error('Please describe the changes you need.');
  }
  const { db } = getFirebaseServices();
  if (!db) throw new Error('Firebase Firestore is not configured.');

  const now = new Date().toISOString();
  const nextCount = params.video.revisionCount + 1;
  const revId = uid('rev');
  const actId = uid('act');
  const vlogId = uid('vlog');
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'videos', params.video.id),
    { status: 'revision_requested', revisionCount: nextCount, updatedAt: now },
    { merge: true },
  );
  // Strictly matches firestore.rules: isBillableExtra: false, extraChargePaise: 0, status: 'open'
  batch.set(
    doc(db, 'revisions', revId),
    stripUndefinedDeep({
      id: revId,
      videoId: params.video.id,
      clientId: params.video.clientId,
      revisionNumber: nextCount,
      summary: params.summary.trim(),
      isBillableExtra: false,
      extraChargePaise: 0,
      requestedByUid: params.userUid,
      status: 'open',
      requestedAt: now,
    }),
  );
  batch.set(
    doc(db, 'activityLogs', actId),
    stripUndefinedDeep({
      id: actId,
      actorName: params.userEmail,
      action: 'Client requested revision',
      entityType: 'video',
      entityId: params.video.id,
      entityLabel: params.video.title,
      details: `Revision #${nextCount}: ${params.summary.trim()}`,
      createdAt: now,
    }),
  );
  batch.set(
    doc(db, 'videoActivityLogs', vlogId),
    stripUndefinedDeep({
      id: vlogId,
      videoId: params.video.id,
      action: 'revision_requested',
      previousValue: `Rev ${params.video.revisionCount}/${params.video.maxRevisions}`,
      newValue: `Rev ${nextCount}/${params.video.maxRevisions}`,
      performedBy: params.userEmail,
      timestamp: now,
      reason: params.summary.trim(),
    }),
  );
  await batch.commit();
}

export async function submitScheduleChangeRequest(params: {
  video: Video;
  clientId: string;
  userUid: string;
  userEmail: string;
  requestedDate: string;
  reason: string;
}): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  const now = new Date().toISOString();
  const id = uid('scr');
  const req: ScheduleChangeRequest = {
    id,
    videoId: params.video.id,
    clientId: params.clientId,
    requestedByUid: params.userUid,
    currentDate: params.video.scheduledPublishDate,
    requestedDate: params.requestedDate,
    reason: params.reason.trim(),
    status: 'pending',
    createdAt: now,
  };
  const batch = writeBatch(db);
  const actId = uid('act');
  batch.set(doc(db, 'scheduleChangeRequests', id), stripUndefinedDeep(req));
  batch.set(
    doc(db, 'activityLogs', actId),
    stripUndefinedDeep({
      id: actId,
      actorName: params.userEmail,
      action: 'Schedule change requested',
      entityType: 'video',
      entityId: params.video.id,
      entityLabel: params.video.title,
      details: `Client asked to move upload to ${params.requestedDate}: ${params.reason.trim()}`,
      createdAt: now,
    }),
  );
  await batch.commit();
}

export async function submitClientPaymentReference(params: {
  clientId: string;
  userEmail: string;
  invoiceId: string;
  invoiceNumber: string;
  amountPaise: number;
  method: PaymentMethod;
  kind: PaymentKind;
  paymentDate: string;
  transactionRef: string;
  notes: string;
}): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  const now = new Date().toISOString();
  const id = uid('pay');
  const actId = uid('act');
  const batch = writeBatch(db);
  // Strictly forced to status: 'pending' — clients can NEVER self-verify!
  batch.set(
    doc(db, 'payments', id),
    stripUndefinedDeep({
      id,
      invoiceId: params.invoiceId,
      clientId: params.clientId,
      amountPaise: Math.round(params.amountPaise),
      method: params.method,
      kind: params.kind,
      status: 'pending',
      paymentDate: params.paymentDate,
      transactionRef: params.transactionRef.trim(),
      notes: params.notes.trim(),
      verificationHistory: [
        {
          id: uid('vh'),
          action: 'recorded',
          performedBy: params.userEmail,
          timestamp: now,
          reason: 'Submitted by client via Client Portal (awaiting admin verification).',
        },
      ],
      createdAt: now,
      updatedAt: now,
    }),
  );
  batch.set(
    doc(db, 'activityLogs', actId),
    stripUndefinedDeep({
      id: actId,
      actorName: params.userEmail,
      action: 'Client submitted payment ref',
      entityType: 'payment',
      entityId: id,
      entityLabel: params.invoiceNumber,
      details: `Pending verification: ₹${(params.amountPaise / 100).toFixed(2)} (Ref: ${params.transactionRef.trim()}).`,
      createdAt: now,
    }),
  );
  await batch.commit();
}

export async function markClientNotificationRead(notificationId: string): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) return;
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'notifications', notificationId),
    { isRead: true, readAt: new Date().toISOString() },
    { merge: true },
  );
  await batch.commit();
}

export async function updateClientOwnProfile(
  clientId: string,
  input: { name: string; phone: string; youtubeChannelUrl: string },
): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  const patch = sanitizeClientProfilePatch(input);
  const batch = writeBatch(db);
  batch.set(doc(db, 'clients', clientId), patch, { merge: true });
  await batch.commit();
}

export async function resolveScheduleChangeRequest(params: {
  requestId: string;
  clientId: string;
  videoId: string;
  videoTitle: string;
  status: 'approved' | 'declined';
  adminNote: string;
  performedBy: string;
}): Promise<void> {
  const { db } = getFirebaseServices();
  if (!db) throw new Error('Firebase Firestore is not configured.');
  const now = new Date().toISOString();
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'scheduleChangeRequests', params.requestId),
    stripUndefinedDeep({
      status: params.status,
      adminNote: params.adminNote.trim() || undefined,
      reviewedAt: now,
    }),
    { merge: true },
  );
  const notifId = uid('notif');
  const actId = uid('act');
  batch.set(
    doc(db, 'notifications', notifId),
    stripUndefinedDeep({
      id: notifId,
      clientId: params.clientId,
      type: 'video_scheduled',
      title: params.status === 'approved' ? 'Schedule change approved' : 'Schedule change declined',
      message:
        params.status === 'approved'
          ? `Your request for "${params.videoTitle}" was approved.${params.adminNote.trim() ? ` Note: ${params.adminNote.trim()}` : ''}`
          : `Your request for "${params.videoTitle}" could not be accommodated.${params.adminNote.trim() ? ` Note: ${params.adminNote.trim()}` : ''}`,
      linkPath: '/portal/calendar',
      isRead: false,
      createdAt: now,
    }),
  );
  batch.set(
    doc(db, 'activityLogs', actId),
    stripUndefinedDeep({
      id: actId,
      actorName: params.performedBy,
      action: params.status === 'approved' ? 'Schedule change approved' : 'Schedule change declined',
      entityType: 'video',
      entityId: params.videoId,
      entityLabel: params.videoTitle,
      details: params.adminNote.trim() || `Marked ${params.status}.`,
      createdAt: now,
    }),
  );
  await batch.commit();
}
