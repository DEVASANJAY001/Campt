import { doc, runTransaction, writeBatch } from 'firebase/firestore';
import { getFirebaseServices } from '../lib/firebase';
import { stripUndefinedDeep } from '../lib/firestoreClean';
import type { ActivityLog, RevisionRecord, Video, VideoActivityLog } from '../types/domain';

/**
 * Atomic Firestore persistence layer for Phase 3 Video Management.
 * Sensitive billing eligibility changes execute inside runTransaction
 * to protect against concurrent edits and duplicate-billing races.
 */

export async function createVideoInFirestore(params: {
  video: Video;
  videoLog: VideoActivityLog;
  activityLog: ActivityLog;
}): Promise<void> {
  const { db, configured, auth } = getFirebaseServices();
  if (!configured || !db || !auth?.currentUser) return;

  const batch = writeBatch(db);
  batch.set(doc(db, 'videos', params.video.id), stripUndefinedDeep(params.video));
  batch.set(doc(db, 'videoActivityLogs', params.videoLog.id), stripUndefinedDeep(params.videoLog));
  batch.set(doc(db, 'activityLogs', params.activityLog.id), stripUndefinedDeep(params.activityLog));
  await batch.commit();
}

export async function updateVideoInFirestore(params: {
  video: Video;
  videoLogs: VideoActivityLog[];
  activityLog?: ActivityLog;
  replaceFullDoc?: boolean;
}): Promise<void> {
  const { db, configured, auth } = getFirebaseServices();
  if (!configured || !db || !auth?.currentUser) return;

  const batch = writeBatch(db);
  const videoRef = doc(db, 'videos', params.video.id);
  const cleanedVideo = stripUndefinedDeep(params.video);
  if (params.replaceFullDoc) {
    batch.set(videoRef, cleanedVideo);
  } else {
    batch.set(videoRef, cleanedVideo, { merge: true });
  }
  for (const log of params.videoLogs) {
    batch.set(doc(db, 'videoActivityLogs', log.id), stripUndefinedDeep(log));
  }
  if (params.activityLog) {
    batch.set(doc(db, 'activityLogs', params.activityLog.id), stripUndefinedDeep(params.activityLog));
  }
  await batch.commit();
}

export async function updateVideoEligibilityTx(params: {
  videoId: string;
  patch: Partial<Video>;
  videoLog: VideoActivityLog;
  activityLog: ActivityLog;
}): Promise<void> {
  const { db, configured, auth } = getFirebaseServices();
  if (!configured || !db || !auth?.currentUser) return;

  const videoRef = doc(db, 'videos', params.videoId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(videoRef);
    if (!snap.exists()) {
      throw new Error('Video document no longer exists in Firestore.');
    }
    tx.set(videoRef, stripUndefinedDeep(params.patch), { merge: true });
    tx.set(doc(db, 'videoActivityLogs', params.videoLog.id), stripUndefinedDeep(params.videoLog));
    tx.set(doc(db, 'activityLogs', params.activityLog.id), stripUndefinedDeep(params.activityLog));
  });
}

export async function saveRevisionInFirestore(params: {
  video: Video;
  revision: RevisionRecord;
  videoLog: VideoActivityLog;
  activityLog: ActivityLog;
}): Promise<void> {
  const { db, configured, auth } = getFirebaseServices();
  if (!configured || !db || !auth?.currentUser) return;

  const batch = writeBatch(db);
  batch.set(doc(db, 'videos', params.video.id), stripUndefinedDeep(params.video), { merge: true });
  batch.set(doc(db, 'revisions', params.revision.id), stripUndefinedDeep(params.revision), { merge: true });
  batch.set(doc(db, 'videoActivityLogs', params.videoLog.id), stripUndefinedDeep(params.videoLog));
  batch.set(doc(db, 'activityLogs', params.activityLog.id), stripUndefinedDeep(params.activityLog));
  await batch.commit();
}
