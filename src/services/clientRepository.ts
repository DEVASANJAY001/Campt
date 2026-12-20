import {
  collection,
  doc,
  getDocs,
  writeBatch,
  query,
  orderBy,
} from 'firebase/firestore';
import { getFirebaseServices } from '../lib/firebase';
import { stripUndefinedDeep } from '../lib/firestoreClean';
import type { ActivityLog, Client, ClientPackage } from '../types/domain';

/**
 * Firestore persistence layer for Phase 2 Client Management.
 * Every write involving pricing uses writeBatch to keep clients,
 * versioned clientPackages, and activityLogs atomically consistent.
 */

export async function fetchClientsFromFirestore(): Promise<{
  clients: Client[];
  clientPackages: ClientPackage[];
}> {
  const { db, configured } = getFirebaseServices();
  if (!configured || !db) {
    throw new Error('Firebase is not configured.');
  }
  const [clientsSnap, packagesSnap] = await Promise.all([
    getDocs(query(collection(db, 'clients'), orderBy('createdAt', 'desc'))),
    getDocs(collection(db, 'clientPackages')),
  ]);
  const clients = clientsSnap.docs.map((d) => ({ ...(d.data() as Client), id: d.id }));
  const clientPackages = packagesSnap.docs.map((d) => ({ ...(d.data() as ClientPackage), id: d.id }));
  return { clients, clientPackages };
}

export async function createClientInFirestore(params: {
  client: Client;
  clientPackage: ClientPackage;
  activityLog: ActivityLog;
}): Promise<void> {
  const { db, configured } = getFirebaseServices();
  if (!configured || !db) return;

  const batch = writeBatch(db);
  batch.set(doc(db, 'clients', params.client.id), stripUndefinedDeep(params.client));
  batch.set(doc(db, 'clientPackages', params.clientPackage.id), stripUndefinedDeep(params.clientPackage));
  batch.set(doc(db, 'activityLogs', params.activityLog.id), stripUndefinedDeep(params.activityLog));
  await batch.commit();
}

export async function updateClientInFirestore(params: {
  client: Client;
  deactivatedPackage?: ClientPackage;
  newActivePackage?: ClientPackage;
  activityLog: ActivityLog;
}): Promise<void> {
  const { db, configured } = getFirebaseServices();
  if (!configured || !db) return;

  const batch = writeBatch(db);
  batch.set(doc(db, 'clients', params.client.id), stripUndefinedDeep(params.client), { merge: true });
  if (params.deactivatedPackage) {
    batch.set(
      doc(db, 'clientPackages', params.deactivatedPackage.id),
      stripUndefinedDeep(params.deactivatedPackage),
      { merge: true },
    );
  }
  if (params.newActivePackage) {
    batch.set(
      doc(db, 'clientPackages', params.newActivePackage.id),
      stripUndefinedDeep(params.newActivePackage),
    );
  }
  batch.set(doc(db, 'activityLogs', params.activityLog.id), stripUndefinedDeep(params.activityLog));
  await batch.commit();
}

export async function updateClientStatusInFirestore(params: {
  client: Client;
  activityLog: ActivityLog;
}): Promise<void> {
  const { db, configured } = getFirebaseServices();
  if (!configured || !db) return;

  const batch = writeBatch(db);
  batch.set(doc(db, 'clients', params.client.id), stripUndefinedDeep(params.client), { merge: true });
  batch.set(doc(db, 'activityLogs', params.activityLog.id), stripUndefinedDeep(params.activityLog));
  await batch.commit();
}
