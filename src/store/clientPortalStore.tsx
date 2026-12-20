import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { getFirebaseServices } from '../lib/firebase';
import { useAuthRole } from './authRoleStore';
import type {
  Client,
  ClientNotification,
  ClientPackage,
  Invoice,
  InvoiceAdjustment,
  InvoiceItem,
  Payment,
  RevisionRecord,
  ScheduleChangeRequest,
  StudioSettings,
  Video,
} from '../types/domain';

interface ClientPortalData {
  loading: boolean;
  error: string | null;
  client: Client | null;
  activePackage: ClientPackage | null;
  videos: Video[];
  revisions: RevisionRecord[];
  invoices: Invoice[];
  invoiceItems: InvoiceItem[];
  invoiceAdjustments: InvoiceAdjustment[];
  payments: Payment[];
  notifications: ClientNotification[];
  scheduleChangeRequests: ScheduleChangeRequest[];
  settings: Partial<StudioSettings>;
}

const EMPTY: ClientPortalData = {
  loading: true,
  error: null,
  client: null,
  activePackage: null,
  videos: [],
  revisions: [],
  invoices: [],
  invoiceItems: [],
  invoiceAdjustments: [],
  payments: [],
  notifications: [],
  scheduleChangeRequests: [],
  settings: {},
};

const ClientPortalContext = createContext<ClientPortalData>(EMPTY);

/**
 * Strictly isolated real-time Firestore store for authenticated clients.
 * Every query filters by `where('clientId', '==', clientId)` so Client A
 * never reads or requests Client B's documents.
 */
export function ClientPortalProvider({ children }: { children: ReactNode }) {
  const { role, clientId } = useAuthRole();
  const [data, setData] = useState<ClientPortalData>(EMPTY);

  useEffect(() => {
    if (role !== 'client' || !clientId) {
      setData({ ...EMPTY, loading: false });
      return;
    }
    const { db } = getFirebaseServices();
    if (!db) {
      setData({ ...EMPTY, loading: false, error: 'Database unavailable.' });
      return;
    }

    setData((prev) => ({ ...prev, loading: true, error: null }));
    const unsubs: Array<() => void> = [];
    const onErr = (err: Error) => {
      setData((prev) => ({ ...prev, loading: false, error: err.message }));
    };

    unsubs.push(
      onSnapshot(
        doc(db, 'clients', clientId),
        (snap) => {
          setData((prev) => ({
            ...prev,
            loading: false,
            client: snap.exists() ? { ...(snap.data() as Client), id: snap.id } : null,
          }));
        },
        onErr,
      ),
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'settings', 'studio'),
        (snap) => {
          if (snap.exists()) {
            setData((prev) => ({ ...prev, settings: snap.data() as StudioSettings }));
          }
        },
        () => {
          // Non-fatal if settings doc not initialized yet
        },
      ),
    );

    const watchMine = <T extends { id: string }>(
      name: string,
      apply: (items: T[]) => Partial<ClientPortalData>,
      extraWhere?: ReturnType<typeof where>,
    ) => {
      const q = extraWhere
        ? query(collection(db, name), where('clientId', '==', clientId), extraWhere)
        : query(collection(db, name), where('clientId', '==', clientId));
      unsubs.push(
        onSnapshot(
          q,
          (snap) => {
            const items = snap.docs.map((d) => ({ ...(d.data() as T), id: d.id }));
            setData((prev) => ({ ...prev, ...apply(items) }));
          },
          onErr,
        ),
      );
    };

    watchMine<ClientPackage>('clientPackages', (pkgs) => ({
      activePackage: pkgs.find((p) => p.isActive) ?? pkgs[0] ?? null,
    }));
    watchMine<Video>('videos', (videos) => ({
      videos: videos.filter((v) => !v.archivedAt).sort((a, b) => b.receivedDate.localeCompare(a.receivedDate)),
    }));
    watchMine<RevisionRecord>('revisions', (revisions) => ({ revisions }));
    // Use equality-only queries per non-draft status so Firestore serves them via
    // automatic single-field index merging (no composite index required!) while
    // still proving `resource.data.status != 'draft'` to Security Rules.
    const visibleStatuses = ['approved', 'sent', 'partially_paid', 'paid', 'overdue', 'cancelled'] as const;
    const invoicesByStatus = new Map<string, Invoice[]>();
    const flushInvoices = () => {
      const merged = new Map<string, Invoice>();
      for (const bucket of invoicesByStatus.values()) {
        for (const inv of bucket) merged.set(inv.id, inv);
      }
      const sorted = Array.from(merged.values()).sort((a, b) => b.issueDate.localeCompare(a.issueDate));
      setData((prev) => ({ ...prev, invoices: sorted }));
    };
    for (const status of visibleStatuses) {
      const iq = query(
        collection(db, 'invoices'),
        where('clientId', '==', clientId),
        where('status', '==', status),
      );
      unsubs.push(
        onSnapshot(
          iq,
          (snap) => {
            invoicesByStatus.set(
              status,
              snap.docs.map((d) => ({ ...(d.data() as Invoice), id: d.id })),
            );
            flushInvoices();
          },
          onErr,
        ),
      );
    }
    watchMine<InvoiceItem>('invoiceItems', (invoiceItems) => ({ invoiceItems }));
    watchMine<InvoiceAdjustment>('invoiceAdjustments', (invoiceAdjustments) => ({ invoiceAdjustments }));
    watchMine<Payment>('payments', (payments) => ({
      payments: payments.sort((a, b) => b.paymentDate.localeCompare(a.paymentDate)),
    }));
    watchMine<ClientNotification>('notifications', (notifications) => ({
      notifications: notifications.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    }));
    watchMine<ScheduleChangeRequest>('scheduleChangeRequests', (scheduleChangeRequests) => ({
      scheduleChangeRequests: scheduleChangeRequests.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    }));

    return () => {
      for (const u of unsubs) u();
    };
  }, [role, clientId]);

  return <ClientPortalContext.Provider value={data}>{children}</ClientPortalContext.Provider>;
}

export function useClientPortal() {
  return useContext(ClientPortalContext);
}
