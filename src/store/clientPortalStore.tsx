import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { getFirebaseServices } from '../lib/firebase';
import { getEffectiveInvoiceStatus } from './selectors';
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

export interface LinkedChannelSummary {
  clientId: string;
  channelName: string;
  pendingApprovals: number;
  outstandingPaise: number;
  totalVideos: number;
}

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
  /** All channels linked to this client login (for the Channel Switcher). */
  linkedChannels: Client[];
  /** Combined real-time overview across every linked channel. */
  channelsSummary: LinkedChannelSummary[];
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
  linkedChannels: [],
  channelsSummary: [],
};

const ClientPortalContext = createContext<ClientPortalData>(EMPTY);

const VISIBLE_INVOICE_STATUSES = ['approved', 'sent', 'partially_paid', 'paid', 'overdue', 'cancelled'] as const;

/**
 * Strictly isolated real-time Firestore store for authenticated clients.
 * - Full workspace queries filter strictly by the currently selected `clientId`.
 * - For multi-channel creators (2+ channels), lightweight per-channel summary
 *   listeners keep the Channel Switcher and combined Dashboard banner live.
 * - Zero composite indexes required (all queries are equality-only).
 */
export function ClientPortalProvider({ children }: { children: ReactNode }) {
  const { role, clientId, linkedClientIds } = useAuthRole();
  const [data, setData] = useState<ClientPortalData>(EMPTY);
  const linkedKey = linkedClientIds.join('|');

  // 1. Watch all linked channel docs + lightweight multi-channel summaries (only when 2+ channels)
  useEffect(() => {
    if (role !== 'client' || linkedClientIds.length === 0) {
      setData((prev) => ({ ...prev, linkedChannels: [], channelsSummary: [] }));
      return;
    }
    const { db } = getFirebaseServices();
    if (!db) return;

    const unsubs: Array<() => void> = [];
    const channelMap = new Map<string, Client>();
    const videoCounts = new Map<string, { total: number; awaiting: number }>();
    const invBalances = new Map<string, Map<string, number>>();

    const flushSummary = () => {
      const channels = linkedClientIds
        .map((id) => channelMap.get(id))
        .filter((c): c is Client => Boolean(c));

      const summary: LinkedChannelSummary[] = channels.map((c) => {
        const vc = videoCounts.get(c.id) ?? { total: 0, awaiting: 0 };
        const statusMap = invBalances.get(c.id);
        let outstanding = 0;
        if (statusMap) {
          for (const val of statusMap.values()) outstanding += val;
        }
        return {
          clientId: c.id,
          channelName: c.channelName,
          pendingApprovals: vc.awaiting,
          outstandingPaise: outstanding,
          totalVideos: vc.total,
        };
      });

      setData((prev) => ({ ...prev, linkedChannels: channels, channelsSummary: summary }));
    };

    for (const cid of linkedClientIds) {
      unsubs.push(
        onSnapshot(
          doc(db, 'clients', cid),
          (snap) => {
            if (snap.exists()) {
              channelMap.set(cid, { ...(snap.data() as Client), id: snap.id });
            } else {
              channelMap.delete(cid);
            }
            flushSummary();
          },
          () => {
            // Non-fatal per-channel listener fallback
          },
        ),
      );

      if (linkedClientIds.length > 1) {
        unsubs.push(
          onSnapshot(
            query(collection(db, 'videos'), where('clientId', '==', cid)),
            (snap) => {
              const active = snap.docs.map((d) => d.data() as Video).filter((v) => !v.archivedAt);
              videoCounts.set(cid, {
                total: active.length,
                awaiting: active.filter((v) => v.status === 'awaiting_approval').length,
              });
              flushSummary();
            },
            () => {},
          ),
        );

        const perStatus = new Map<string, number>();
        invBalances.set(cid, perStatus);
        for (const st of ['approved', 'sent', 'partially_paid', 'overdue'] as const) {
          unsubs.push(
            onSnapshot(
              query(collection(db, 'invoices'), where('clientId', '==', cid), where('status', '==', st)),
              (snap) => {
                let sum = 0;
                for (const d of snap.docs) {
                  const inv = { ...(d.data() as Invoice), id: d.id };
                  const eff = getEffectiveInvoiceStatus(inv);
                  if (eff !== 'paid' && eff !== 'cancelled' && inv.balancePaise > 0) {
                    sum += inv.balancePaise;
                  }
                }
                perStatus.set(st, sum);
                flushSummary();
              },
              () => {},
            ),
          );
        }
      }
    }

    return () => {
      for (const u of unsubs) u();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, linkedKey]);

  // 2. Watch detailed records strictly for the currently selected active channel (`clientId`)
  useEffect(() => {
    if (role !== 'client' || !clientId) {
      setData((prev) => ({ ...prev, ...EMPTY, loading: false, linkedChannels: prev.linkedChannels, channelsSummary: prev.channelsSummary }));
      return;
    }
    const { db } = getFirebaseServices();
    if (!db) {
      setData((prev) => ({ ...prev, loading: false, error: 'Database unavailable.' }));
      return;
    }

    setData((prev) => ({
      ...EMPTY,
      settings: prev.settings,
      linkedChannels: prev.linkedChannels,
      channelsSummary: prev.channelsSummary,
      loading: true,
      error: null,
    }));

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
        () => {},
      ),
    );

    const watchMine = <T extends { id: string }>(
      name: string,
      apply: (items: T[]) => Partial<ClientPortalData>,
    ) => {
      const q = query(collection(db, name), where('clientId', '==', clientId));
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

    const invoicesByStatus = new Map<string, Invoice[]>();
    const flushInvoices = () => {
      const merged = new Map<string, Invoice>();
      for (const bucket of invoicesByStatus.values()) {
        for (const inv of bucket) merged.set(inv.id, inv);
      }
      const sorted = Array.from(merged.values()).sort((a, b) => b.issueDate.localeCompare(a.issueDate));
      setData((prev) => ({ ...prev, invoices: sorted }));
    };
    for (const status of VISIBLE_INVOICE_STATUSES) {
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
