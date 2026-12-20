import {
  collection,
  doc,
  onSnapshot,
  runTransaction,
  writeBatch,
  type FirestoreError,
} from 'firebase/firestore';
import { getFirebaseServices } from '../lib/firebase';
import { stripUndefinedDeep } from '../lib/firestoreClean';
import type {
  ActivityLog,
  AdminInvitation,
  Client,
  ClientPackage,
  Invoice,
  InvoiceAdjustment,
  InvoiceItem,
  Payment,
  PaymentReminder,
  RevisionRecord,
  ScheduleChangeRequest,
  ServiceItem,
  StudioSettings,
  StudioState,
  UserAccount,
  ClientNotification,
  Video,
  VideoActivityLog,
} from '../types/domain';

export type SyncStatus = 'demo' | 'auth_required' | 'connecting' | 'live' | 'error';

/**
 * Real-time Cloud Firestore subscription engine.
 * Subscribes to every studio collection with onSnapshot so dashboard KPIs,
 * tables, Kanban cards, invoices, and payments stay live across tabs/devices.
 */
export function subscribeToStudioFirestore(
  onPatch: (patch: Partial<StudioState>) => void,
  onReady: () => void,
  onError: (err: FirestoreError) => void,
): () => void {
  const { db, configured } = getFirebaseServices();
  if (!configured || !db) {
    return () => undefined;
  }

  const expected = 17;
  const loaded = new Set<string>();
  const markLoaded = (key: string) => {
    loaded.add(key);
    if (loaded.size >= expected) onReady();
  };

  const unsubs: Array<() => void> = [];

  const watchCol = <T extends { id: string }>(
    name: string,
    apply: (items: T[]) => Partial<StudioState>,
  ) => {
    const unsub = onSnapshot(
      collection(db, name),
      (snap) => {
        const items = snap.docs.map((d) => ({ ...(d.data() as T), id: d.id }));
        onPatch(apply(items));
        markLoaded(name);
      },
      (err) => {
        const tagged = Object.assign(new Error(`[${name}] ${err.message}`), {
          name: err.name,
          code: err.code,
        }) as unknown as FirestoreError;
        onError(tagged);
      },
    );
    unsubs.push(unsub);
  };

  watchCol<Client>('clients', (clients) => ({
    clients: [...clients].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  }));
  watchCol<ClientPackage>('clientPackages', (clientPackages) => ({ clientPackages }));
  watchCol<ServiceItem>('services', (services) => ({ services }));
  watchCol<Video>('videos', (videos) => ({
    videos: [...videos].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  }));
  watchCol<RevisionRecord>('revisions', (revisions) => ({ revisions }));
  watchCol<VideoActivityLog>('videoActivityLogs', (videoActivityLogs) => ({
    videoActivityLogs: [...videoActivityLogs].sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
  }));
  watchCol<Invoice>('invoices', (invoices) => ({
    invoices: [...invoices].sort((a, b) => b.issueDate.localeCompare(a.issueDate)),
  }));
  watchCol<InvoiceItem>('invoiceItems', (invoiceItems) => ({ invoiceItems }));
  watchCol<InvoiceAdjustment>('invoiceAdjustments', (invoiceAdjustments) => ({
    invoiceAdjustments: [...invoiceAdjustments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  }));
  watchCol<Payment>('payments', (payments) => ({
    payments: [...payments].sort((a, b) => b.paymentDate.localeCompare(a.paymentDate)),
  }));
  watchCol<PaymentReminder>('paymentReminders', (paymentReminders) => ({
    paymentReminders: [...paymentReminders].sort((a, b) => b.sentAt.localeCompare(a.sentAt)),
  }));
  unsubs.push(
    onSnapshot(
      collection(db, 'users'),
      (snap) => {
        const portalAccounts = snap.docs.map((d) => ({ ...(d.data() as UserAccount), uid: d.id }));
        onPatch({ portalAccounts });
        markLoaded('users');
      },
      (err) => {
        const tagged = Object.assign(new Error(`[users] ${err.message}`), {
          name: err.name,
          code: err.code,
        }) as unknown as FirestoreError;
        onError(tagged);
      },
    ),
  );
  watchCol<AdminInvitation>('adminInvitations', (adminInvitations) => ({
    adminInvitations: [...adminInvitations].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  }));
  watchCol<ClientNotification>('notifications', (notifications) => ({
    notifications: [...notifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  }));
  watchCol<ScheduleChangeRequest>('scheduleChangeRequests', (scheduleChangeRequests) => ({
    scheduleChangeRequests: [...scheduleChangeRequests].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  }));
  watchCol<ActivityLog>('activityLogs', (activityLogs) => ({
    activityLogs: [...activityLogs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 100),
  }));

  unsubs.push(
    onSnapshot(
      doc(db, 'settings', 'studio'),
      (snap) => {
        if (snap.exists()) {
          onPatch({ settings: snap.data() as StudioSettings });
        }
        markLoaded('settings');
      },
      (err) => {
        const tagged = Object.assign(new Error(`[settings/studio] ${err.message}`), {
          name: err.name,
          code: err.code,
        }) as unknown as FirestoreError;
        onError(tagged);
      },
    ),
  );

  return () => {
    for (const u of unsubs) u();
  };
}

export async function createInvoiceInFirestore(params: {
  invoice: Invoice;
  items: InvoiceItem[];
  lockedVideoIds?: string[];
  lockedRevisionIds?: string[];
  invoicePrefix: string;
  activityLog: ActivityLog;
}): Promise<{ invoiceNumber: string; nextInvoiceSequence: number }> {
  const { db, configured, auth } = getFirebaseServices();
  if (!configured || !db || !auth?.currentUser) {
    return { invoiceNumber: params.invoice.invoiceNumber, nextInvoiceSequence: 0 };
  }

  const settingsRef = doc(db, 'settings', 'studio');
  return runTransaction(db, async (tx) => {
    const settingsSnap = await tx.get(settingsRef);
    const currentSeq = Number(settingsSnap.data()?.nextInvoiceSequence ?? 1001);
    const nextSeq = currentSeq + 1;
    const year = new Date().getFullYear();
    const invoiceNumber = `${params.invoicePrefix || 'INV'}-${year}-${currentSeq}`;

    // Verify none of the linked videos are already invoiced (duplicate-billing lock)
    const videoRefs = (params.lockedVideoIds ?? []).map((id) => doc(db, 'videos', id));
    for (const vRef of videoRefs) {
      const vSnap = await tx.get(vRef);
      if (vSnap.exists() && vSnap.data()?.invoicedInvoiceId) {
        throw new Error(`Video "${vSnap.data()?.title ?? vRef.id}" is already billed on another invoice.`);
      }
    }

    const finalInvoice = stripUndefinedDeep({ ...params.invoice, invoiceNumber });
    tx.set(doc(db, 'invoices', finalInvoice.id), finalInvoice);
    for (const item of params.items) {
      tx.set(doc(db, 'invoiceItems', item.id), stripUndefinedDeep(item));
    }
    for (const vRef of videoRefs) {
      tx.set(vRef, { billingStatus: 'invoiced', invoicedInvoiceId: finalInvoice.id }, { merge: true });
    }
    for (const revId of params.lockedRevisionIds ?? []) {
      tx.set(doc(db, 'revisions', revId), { invoicedInvoiceId: finalInvoice.id }, { merge: true });
    }
    tx.set(settingsRef, { nextInvoiceSequence: nextSeq }, { merge: true });
    tx.set(
      doc(db, 'activityLogs', params.activityLog.id),
      stripUndefinedDeep({ ...params.activityLog, entityLabel: invoiceNumber }),
    );
    return { invoiceNumber, nextInvoiceSequence: nextSeq };
  });
}

export async function cancelInvoiceTx(params: {
  invoice: Invoice;
  unlockedVideoIds: string[];
  unlockedRevisionIds: string[];
  activityLog: ActivityLog;
}): Promise<void> {
  const { db, configured, auth } = getFirebaseServices();
  if (!configured || !db || !auth?.currentUser) return;

  const batch = writeBatch(db);
  batch.set(doc(db, 'invoices', params.invoice.id), stripUndefinedDeep(params.invoice), { merge: true });
  for (const vidId of params.unlockedVideoIds) {
    batch.set(
      doc(db, 'videos', vidId),
      { billingStatus: 'eligible', invoicedInvoiceId: null },
      { merge: true },
    );
  }
  for (const revId of params.unlockedRevisionIds) {
    batch.set(doc(db, 'revisions', revId), { invoicedInvoiceId: null }, { merge: true });
  }
  batch.set(doc(db, 'activityLogs', params.activityLog.id), stripUndefinedDeep(params.activityLog));
  await batch.commit();
}

export async function addInvoiceAdjustmentTx(params: {
  adjustment: InvoiceAdjustment;
  updatedInvoice: Invoice;
  activityLog: ActivityLog;
}): Promise<void> {
  const { db, configured, auth } = getFirebaseServices();
  if (!configured || !db || !auth?.currentUser) return;

  const batch = writeBatch(db);
  batch.set(doc(db, 'invoiceAdjustments', params.adjustment.id), stripUndefinedDeep(params.adjustment));
  batch.set(doc(db, 'invoices', params.updatedInvoice.id), stripUndefinedDeep(params.updatedInvoice), {
    merge: true,
  });
  batch.set(doc(db, 'activityLogs', params.activityLog.id), stripUndefinedDeep(params.activityLog));
  await batch.commit();
}

export async function updateInvoiceStatusInFirestore(params: {
  invoice: Invoice;
  activityLog: ActivityLog;
}): Promise<void> {
  const { db, configured, auth } = getFirebaseServices();
  if (!configured || !db || !auth?.currentUser) return;

  const batch = writeBatch(db);
  batch.set(doc(db, 'invoices', params.invoice.id), stripUndefinedDeep(params.invoice), { merge: true });
  batch.set(doc(db, 'activityLogs', params.activityLog.id), stripUndefinedDeep(params.activityLog));
  await batch.commit();
}

export async function recordPaymentTx(params: {
  payment: Payment;
  updatedInvoice: Invoice;
  activityLog: ActivityLog;
}): Promise<void> {
  const { db, configured, auth } = getFirebaseServices();
  if (!configured || !db || !auth?.currentUser) return;

  await runTransaction(db, async (tx) => {
    const invRef = doc(db, 'invoices', params.updatedInvoice.id);
    const snap = await tx.get(invRef);
    if (!snap.exists()) {
      throw new Error('Invoice no longer exists in Firestore.');
    }
    tx.set(doc(db, 'payments', params.payment.id), stripUndefinedDeep(params.payment), { merge: true });
    tx.set(invRef, stripUndefinedDeep(params.updatedInvoice), { merge: true });
    tx.set(doc(db, 'activityLogs', params.activityLog.id), stripUndefinedDeep(params.activityLog));
  });
}

export async function verifyPaymentWithReceiptTx(params: {
  payment: Payment;
  updatedInvoice: Invoice;
  activityLog: ActivityLog;
}): Promise<{ receiptNumber: string; nextReceiptSequence: number }> {
  const { db, configured, auth } = getFirebaseServices();
  if (!configured || !db || !auth?.currentUser) {
    return { receiptNumber: params.payment.receiptNumber || '', nextReceiptSequence: 0 };
  }

  const payRef = doc(db, 'payments', params.payment.id);
  const invRef = doc(db, 'invoices', params.updatedInvoice.id);
  const settingsRef = doc(db, 'settings', 'studio');

  return runTransaction(db, async (tx) => {
    const paySnap = await tx.get(payRef);
    if (paySnap.exists() && paySnap.data()?.status === 'verified') {
      throw new Error('This payment has already been verified.');
    }
    const invSnap = await tx.get(invRef);
    if (!invSnap.exists()) {
      throw new Error('Invoice no longer exists in Firestore.');
    }
    const setSnap = await tx.get(settingsRef);
    const seq = Number(setSnap.data()?.nextReceiptSequence ?? 1001);
    const nextSeq = seq + 1;
    const receiptNumber = `RCP-${new Date().getFullYear()}-${seq}`;

    const finalPayment = stripUndefinedDeep({ ...params.payment, receiptNumber });
    tx.set(payRef, finalPayment, { merge: true });
    tx.set(invRef, stripUndefinedDeep(params.updatedInvoice), { merge: true });
    tx.set(
      doc(db, 'receipts', receiptNumber),
      stripUndefinedDeep({
        id: receiptNumber,
        receiptNumber,
        paymentId: finalPayment.id,
        invoiceId: params.updatedInvoice.id,
        invoiceNumber: params.updatedInvoice.invoiceNumber,
        clientId: finalPayment.clientId,
        amountPaise: finalPayment.amountPaise,
        method: finalPayment.method,
        transactionRef: finalPayment.transactionRef,
        remainingBalancePaise: params.updatedInvoice.balancePaise,
        verifiedBy: finalPayment.verifiedBy || 'Admin',
        verifiedAt: finalPayment.verifiedAt || new Date().toISOString(),
      }),
    );
    tx.set(settingsRef, { nextReceiptSequence: nextSeq }, { merge: true });
    tx.set(doc(db, 'activityLogs', params.activityLog.id), stripUndefinedDeep(params.activityLog));
    return { receiptNumber, nextReceiptSequence: nextSeq };
  });
}

export async function rejectPaymentInFirestore(params: {
  payment: Payment;
  activityLog: ActivityLog;
}): Promise<void> {
  const { db, configured, auth } = getFirebaseServices();
  if (!configured || !db || !auth?.currentUser) return;

  const batch = writeBatch(db);
  batch.set(doc(db, 'payments', params.payment.id), stripUndefinedDeep(params.payment), { merge: true });
  batch.set(doc(db, 'activityLogs', params.activityLog.id), stripUndefinedDeep(params.activityLog));
  await batch.commit();
}

export async function recordReminderInFirestore(params: {
  reminder: PaymentReminder;
  activityLog: ActivityLog;
}): Promise<void> {
  const { db, configured, auth } = getFirebaseServices();
  if (!configured || !db || !auth?.currentUser) return;

  const batch = writeBatch(db);
  batch.set(doc(db, 'paymentReminders', params.reminder.id), stripUndefinedDeep(params.reminder));
  batch.set(doc(db, 'activityLogs', params.activityLog.id), stripUndefinedDeep(params.activityLog));
  await batch.commit();
}

export async function saveSettingsInFirestore(params: {
  settings: StudioSettings;
  activityLog: ActivityLog;
}): Promise<void> {
  const { db, configured, auth } = getFirebaseServices();
  if (!configured || !db || !auth?.currentUser) return;

  const batch = writeBatch(db);
  batch.set(doc(db, 'settings', 'studio'), stripUndefinedDeep(params.settings), { merge: true });
  batch.set(doc(db, 'activityLogs', params.activityLog.id), stripUndefinedDeep(params.activityLog));
  await batch.commit();
}

export async function seedDefaultServicesToFirestore(services: ServiceItem[]): Promise<void> {
  const { db, configured, auth } = getFirebaseServices();
  if (!configured || !db || !auth?.currentUser) return;

  const batch = writeBatch(db);
  for (const srv of services) {
    batch.set(doc(db, 'services', srv.id), stripUndefinedDeep(srv), { merge: true });
  }
  await batch.commit();
}
