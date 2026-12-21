import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { addDays, endOfMonth, format, startOfMonth } from 'date-fns';
import { createDemoSeedState, createEmptyState } from '../data/seedData';
import { getFirebaseServices, isFirebaseConfigured } from '../lib/firebase';
import { calculateInvoiceTotals, calculateLineTotalPaise } from '../lib/money';
import { todayISO } from '../lib/dates';
import type {
  AccountStatus,
  ActivityLog,
  BillableEligibility,
  Client,
  ClientPackage,
  Invoice,
  InvoiceAdjustment,
  InvoiceItem,
  InvoicePartySnapshot,
  Payment,
  PaymentKind,
  PaymentMethod,
  PaymentReminder,
  RevisionRecord,
  ScheduleHistoryEntry,
  StudioSettings,
  StudioState,
  Video,
  VideoActivityLog,
  VideoBillingStatus,
  VideoStatus,
} from '../types/domain';
import { BILLABLE_ELIGIBILITY_META, VIDEO_STATUS_META } from '../types/domain';
import { hasPackagePricingChanged } from '../lib/clientRules';
import { eligibilityToBillingStatus, resolveBillableEligibility } from '../lib/videoRules';
import {
  createClientInFirestore,
  fetchClientsFromFirestore,
  updateClientInFirestore,
  updateClientStatusInFirestore,
} from '../services/clientRepository';
import { onAuthStateChanged } from 'firebase/auth';
import {
  addInvoiceAdjustmentTx,
  cancelInvoiceTx,
  createInvoiceInFirestore,
  recordPaymentTx,
  recordReminderInFirestore,
  rejectPaymentInFirestore,
  saveSettingsInFirestore,
  seedDefaultServicesToFirestore,
  subscribeToStudioFirestore,
  updateInvoiceStatusInFirestore,
  verifyPaymentWithReceiptTx,
  type SyncStatus,
} from '../services/firestoreSync';
import { buildGenerationKey, hasDuplicateInvoiceForPeriod } from '../lib/billingRules';
import {
  createVideoInFirestore,
  saveRevisionInFirestore,
  updateVideoEligibilityTx,
  updateVideoInFirestore,
} from '../services/videoRepository';
import { pushClientNotification } from '../services/clientPortalService';

const STORAGE_KEY = 'framebill_studio_state_v1';

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Prevents duplicate rows when Firestore's local latency-compensated
 * `onSnapshot` fires before `await writeBatch.commit()` resolves.
 */
function prependUnique<T extends { id: string }>(list: T[], item: T): T[] {
  return [item, ...list.filter((existing) => existing.id !== item.id)];
}

function prependManyUnique<T extends { id: string }>(list: T[], items: T[]): T[] {
  const incomingIds = new Set(items.map((i) => i.id));
  return [...items, ...list.filter((existing) => !incomingIds.has(existing.id))];
}

export interface AddClientInput {
  name: string;
  channelName: string;
  email: string;
  phone: string;
  youtubeChannelUrl: string;
  serviceStartDate: string;
  billingCycleStartDay: number;
  paymentDueDays: number;
  monthlyVideoTarget: number;
  editingRatePaise: number;
  channelManagementFeePaise: number;
  advancePaymentPercent: number;
  serviceRateOverrides?: Record<string, number>;
  notes: string;
}

export interface UpdateClientInput extends AddClientInput {
  accountStatus?: AccountStatus;
}

export interface AddVideoInput {
  clientId: string;
  title: string;
  description: string;
  assignedEditor: string;
  receivedDate?: string;
  deadline: string;
  durationMinutes: number;
  editingRatePaise?: number;
  rawFootageUrl?: string;
  referenceUrl?: string;
  finalVideoUrl?: string;
  youtubeUrl?: string;
  scheduledPublishDate?: string;
  publishedDate?: string;
  billableEligibility?: BillableEligibility;
  billableReason?: string;
  billingNotes?: string;
  internalNotes: string;
}

export interface UpdateVideoInput {
  title?: string;
  description?: string;
  durationMinutes?: number;
  receivedDate?: string;
  deadline?: string;
  assignedEditor?: string;
  editingRatePaise?: number;
  rawFootageUrl?: string;
  referenceUrl?: string;
  finalVideoUrl?: string;
  youtubeUrl?: string;
  scheduledPublishDate?: string;
  publishedDate?: string;
  editingStartedAt?: string;
  editingCompletedAt?: string;
  billingNotes?: string;
  internalNotes?: string;
}

export interface CreateInvoiceItemInput {
  serviceId?: string;
  videoId?: string;
  videoIds?: string[];
  revisionId?: string;
  description: string;
  quantity: number;
  unitPricePaise: number;
}

export interface CreateInvoiceInput {
  clientId: string;
  billingPeriodStart: string;
  billingPeriodEnd: string;
  issueDate: string;
  dueDate: string;
  items: CreateInvoiceItemInput[];
  discountPaise: number;
  taxRatePercent: number;
  advancePercent?: number;
  notes: string;
  status: 'draft' | 'approved' | 'sent';
  enforcePeriodUniqueness?: boolean;
}

export interface ScheduleVideoInput {
  videoId: string;
  scheduledPublishDate: string;
  scheduledTime: string;
  timezone: string;
  publishingNotes?: string;
  youtubeTitle?: string;
  youtubeDescription?: string;
  thumbnailUrl?: string;
  conflictResolutionReason?: string;
}

export interface RecordPaymentInput {
  invoiceId: string;
  amountPaise: number;
  method: PaymentMethod;
  kind: PaymentKind;
  paymentDate: string;
  transactionRef: string;
  notes: string;
  verifyImmediately: boolean;
}

interface DataStoreContextValue {
  state: StudioState;
  firebaseConfigured: boolean;
  syncStatus: SyncStatus;
  syncError: string | null;
  authReady: boolean;
  isAuthenticated: boolean;
  clientsLoading: boolean;
  clientsError: string | null;
  refreshClients: () => Promise<void>;
  initializeDefaultServices: () => Promise<void>;
  updateServiceDefaultPrice: (serviceId: string, pricePaise: number) => Promise<void>;
  addClient: (input: AddClientInput) => Promise<Client>;
  updateClient: (clientId: string, input: UpdateClientInput) => Promise<{ client: Client; pricingVersioned: boolean }>;
  setClientAccountStatus: (clientId: string, status: AccountStatus) => Promise<void>;
  addVideo: (input: AddVideoInput) => Promise<Video>;
  updateVideo: (videoId: string, patch: UpdateVideoInput) => Promise<void>;
  updateVideoStatus: (videoId: string, status: VideoStatus) => Promise<void>;
  updateVideoBillingStatus: (videoId: string, billingStatus: VideoBillingStatus, reason?: string) => void;
  updateBillableEligibility: (
    videoId: string,
    eligibility: BillableEligibility,
    reason: string,
    options?: { isOverride?: boolean },
  ) => Promise<void>;
  archiveVideo: (videoId: string, reason?: string) => Promise<void>;
  restoreVideo: (videoId: string) => Promise<void>;
  scheduleVideo: (input: ScheduleVideoInput) => Promise<void>;
  rescheduleVideo: (params: {
    videoId: string;
    newDate: string;
    newTime?: string;
    reason?: string;
    conflictResolved?: boolean;
  }) => Promise<void>;
  cancelVideoSchedule: (videoId: string, reason?: string) => Promise<void>;
  markVideoPublished: (videoId: string, youtubeUrl?: string) => Promise<void>;
  addRevision: (params: {
    videoId: string;
    summary: string;
    setRevisionRequestedStatus?: boolean;
  }) => Promise<RevisionRecord>;
  completeRevision: (params: {
    revisionId: string;
    resolutionNotes: string;
    isBillableExtra?: boolean;
    extraChargePaise?: number;
  }) => Promise<void>;
  createInvoice: (input: CreateInvoiceInput) => Promise<Invoice>;
  updateInvoiceStatus: (invoiceId: string, status: Invoice['status']) => void;
  cancelInvoice: (invoiceId: string, reason: string) => Promise<void>;
  addInvoiceAdjustment: (params: {
    invoiceId: string;
    type: 'credit' | 'debit';
    amountPaise: number;
    reason: string;
  }) => Promise<void>;
  recordPayment: (input: RecordPaymentInput) => { ok: true; payment: Payment } | { ok: false; error: string };
  verifyPayment: (paymentId: string) => void;
  rejectPayment: (paymentId: string, reason: string) => Promise<void>;
  recordPaymentReminder: (params: {
    invoiceId: string;
    clientId: string;
    channel: 'whatsapp' | 'copy';
    message: string;
  }) => Promise<void>;
  updateSettings: (patch: Partial<StudioSettings>) => void;
  resetDemoData: () => void;
  clearToEmptyWorkspace: () => void;
  loadDemoData: () => void;
}

const DataStoreContext = createContext<DataStoreContextValue | null>(null);

function loadInitialState(): StudioState {
  // When Firebase is configured, NEVER load mock seed data or localStorage cache.
  if (isFirebaseConfigured) {
    return createEmptyState(false);
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StudioState;
      if (parsed && Array.isArray(parsed.clients) && Array.isArray(parsed.services)) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupt storage
  }
  return createDemoSeedState();
}

function appendLog(
  logs: ActivityLog[],
  actorName: string,
  action: string,
  entityType: ActivityLog['entityType'],
  entityId: string,
  entityLabel: string,
  details: string,
): ActivityLog[] {
  const entry: ActivityLog = {
    id: uid('act'),
    actorName,
    action,
    entityType,
    entityId,
    entityLabel,
    details,
    createdAt: new Date().toISOString(),
  };
  return [entry, ...logs].slice(0, 100);
}

function recomputeInvoiceBalance(
  invoice: Invoice,
  payments: Payment[],
  adjustments: InvoiceAdjustment[] = [],
): Invoice {
  if (invoice.status === 'cancelled') return invoice;
  const verifiedPaid = payments
    .filter((p) => p.invoiceId === invoice.id && p.status === 'verified')
    .reduce((sum, p) => sum + p.amountPaise, 0);
  const netCredits = adjustments
    .filter((a) => a.invoiceId === invoice.id)
    .reduce((sum, a) => sum + (a.type === 'credit' ? a.amountPaise : -a.amountPaise), 0);
  const effectiveTotal = Math.max(0, invoice.grandTotalPaise - netCredits);
  const balancePaise = Math.max(0, effectiveTotal - verifiedPaid);
  let nextStatus = invoice.status;
  if (verifiedPaid >= effectiveTotal && effectiveTotal > 0) {
    nextStatus = 'paid';
  } else if (verifiedPaid > 0) {
    nextStatus = 'partially_paid';
  }
  return {
    ...invoice,
    creditsPaise: netCredits,
    amountPaidPaise: verifiedPaid,
    balancePaise,
    status: nextStatus,
    updatedAt: new Date().toISOString(),
  };
}

export function DataStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StudioState>(loadInitialState);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isFirebaseConfigured ? 'auth_required' : 'demo',
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(!isFirebaseConfigured);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(!isFirebaseConfigured);
  const [clientsLoading, setClientsLoading] = useState<boolean>(false);
  const [clientsError, setClientsError] = useState<string | null>(null);

  // Persist to localStorage ONLY in offline Demo Mode (never in live Firebase mode)
  useEffect(() => {
    if (isFirebaseConfigured) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  // Real-time Cloud Firestore subscription driven by Firebase Auth state
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const { auth } = getFirebaseServices();
    if (!auth) return;

    let unsubscribeFirestore: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (unsubscribeFirestore) {
        unsubscribeFirestore();
        unsubscribeFirestore = null;
      }
      setAuthReady(true);

      if (!user) {
        setIsAuthenticated(false);
        setSyncStatus('auth_required');
        setSyncError(null);
        setState(createEmptyState(false));
        return;
      }

      setIsAuthenticated(true);
      setSyncStatus('connecting');
      setSyncError(null);
      setClientsLoading(true);
      setClientsError(null);
      setState((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          adminName: prev.settings.adminName || user.displayName || 'Admin',
          adminEmail: prev.settings.adminEmail || user.email || '',
        },
      }));

      unsubscribeFirestore = subscribeToStudioFirestore(
        (patch) => {
          setState((prev) => ({
            ...prev,
            isDemoMode: false,
            ...patch,
            // Deep-merge settings so a partial Firestore doc never wipes defaults to undefined
            settings: patch.settings
              ? {
                  ...prev.settings,
                  ...patch.settings,
                  adminName: patch.settings.adminName || prev.settings.adminName,
                  adminEmail: patch.settings.adminEmail || prev.settings.adminEmail,
                  nextInvoiceSequence:
                    Number.isFinite(Number(patch.settings.nextInvoiceSequence)) &&
                    Number(patch.settings.nextInvoiceSequence) > 0
                      ? Number(patch.settings.nextInvoiceSequence)
                      : prev.settings.nextInvoiceSequence,
                  defaultTaxRatePercent: Number.isFinite(Number(patch.settings.defaultTaxRatePercent))
                    ? Number(patch.settings.defaultTaxRatePercent)
                    : prev.settings.defaultTaxRatePercent,
                  defaultPaymentTermsDays:
                    Number.isFinite(Number(patch.settings.defaultPaymentTermsDays)) &&
                    Number(patch.settings.defaultPaymentTermsDays) > 0
                      ? Number(patch.settings.defaultPaymentTermsDays)
                      : prev.settings.defaultPaymentTermsDays,
                }
              : prev.settings,
          }));
        },
        () => {
          setSyncStatus('live');
          setClientsLoading(false);
        },
        (err) => {
          setSyncStatus('error');
          setSyncError(err.message || 'Firestore real-time sync failed.');
          setClientsError(err.message || 'Firestore permission or connection error.');
          setClientsLoading(false);
        },
      );
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeFirestore) unsubscribeFirestore();
    };
  }, []);

  const canSyncFirestore = () => Boolean(isFirebaseConfigured && getFirebaseServices().auth?.currentUser);

  const refreshClients = async () => {
    if (!canSyncFirestore()) return;
    setClientsLoading(true);
    setClientsError(null);
    try {
      const { clients, clientPackages } = await fetchClientsFromFirestore();
      setState((prev) => ({
        ...prev,
        isDemoMode: false,
        clients,
        clientPackages,
      }));
    } catch (err) {
      setClientsError(err instanceof Error ? err.message : 'Failed to load clients from Firestore.');
    } finally {
      setClientsLoading(false);
    }
  };

  const value = useMemo<DataStoreContextValue>(() => {
    const actor = () => state.settings.adminName || 'Studio Admin';

    const addClient = async (input: AddClientInput): Promise<Client> => {
      const now = new Date().toISOString();
      const clientId = uid('cli');
      const client: Client = {
        id: clientId,
        name: input.name.trim(),
        channelName: input.channelName.trim(),
        email: input.email.trim(),
        phone: input.phone.trim(),
        youtubeChannelUrl: input.youtubeChannelUrl.trim(),
        serviceStartDate: input.serviceStartDate || todayISO(),
        billingCycleStartDay: Math.min(28, Math.max(1, input.billingCycleStartDay || 1)),
        paymentDueDays: Math.max(1, input.paymentDueDays || 7),
        accountStatus: 'active',
        notes: input.notes.trim(),
        createdAt: now,
        updatedAt: now,
      };
      const pkg: ClientPackage = {
        id: uid('pkg'),
        clientId,
        monthlyVideoTarget: Math.max(1, input.monthlyVideoTarget || 20),
        editingRatePaise: Math.max(0, Math.round(input.editingRatePaise)),
        channelManagementFeePaise: Math.max(0, Math.round(input.channelManagementFeePaise)),
        advancePaymentPercent: Math.min(100, Math.max(0, input.advancePaymentPercent)),
        serviceRateOverrides: { ...(input.serviceRateOverrides ?? {}) },
        effectiveFrom: client.serviceStartDate,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };
      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: 'Client added',
        entityType: 'client',
        entityId: clientId,
        entityLabel: client.channelName,
        details: `Added ${client.name} (${pkg.monthlyVideoTarget} videos/mo @ ₹${(pkg.editingRatePaise / 100).toFixed(0)} + ₹${(pkg.channelManagementFeePaise / 100).toFixed(0)} mgmt).`,
        createdAt: now,
      };

      if (canSyncFirestore()) {
        await createClientInFirestore({ client, clientPackage: pkg, activityLog });
      }

      setState((prev) => ({
        ...prev,
        clients: prependUnique(prev.clients, client),
        clientPackages: prependUnique(prev.clientPackages, pkg),
        activityLogs: prependUnique(prev.activityLogs, activityLog).slice(0, 100),
      }));
      return client;
    };

    const updateClient = async (
      clientId: string,
      input: UpdateClientInput,
    ): Promise<{ client: Client; pricingVersioned: boolean }> => {
      const existing = state.clients.find((c) => c.id === clientId);
      if (!existing) throw new Error('Client record not found.');

      const now = new Date().toISOString();
      const nextStatus = input.accountStatus ?? existing.accountStatus;
      const updatedClient: Client = {
        ...existing,
        name: input.name.trim(),
        channelName: input.channelName.trim(),
        email: input.email.trim(),
        phone: input.phone.trim(),
        youtubeChannelUrl: input.youtubeChannelUrl.trim(),
        serviceStartDate: input.serviceStartDate || existing.serviceStartDate,
        billingCycleStartDay: Math.min(28, Math.max(1, input.billingCycleStartDay || 1)),
        paymentDueDays: Math.max(1, input.paymentDueDays || 7),
        accountStatus: nextStatus,
        archivedAt:
          nextStatus === 'archived'
            ? existing.archivedAt ?? now
            : undefined,
        notes: input.notes.trim(),
        updatedAt: now,
      };

      const activePkg = state.clientPackages.find((p) => p.clientId === clientId && p.isActive);
      const nextPricing = {
        monthlyVideoTarget: Math.max(1, input.monthlyVideoTarget || 20),
        editingRatePaise: Math.max(0, Math.round(input.editingRatePaise)),
        channelManagementFeePaise: Math.max(0, Math.round(input.channelManagementFeePaise)),
        advancePaymentPercent: Math.min(100, Math.max(0, input.advancePaymentPercent)),
        serviceRateOverrides: { ...(input.serviceRateOverrides ?? {}) },
      };

      const pricingVersioned = hasPackagePricingChanged(activePkg, nextPricing);
      const deactivatedPackage: ClientPackage | undefined =
        pricingVersioned && activePkg
          ? { ...activePkg, isActive: false, effectiveTo: todayISO(), updatedAt: now }
          : undefined;
      const newActivePackage: ClientPackage | undefined = pricingVersioned
        ? {
            id: uid('pkg'),
            clientId,
            ...nextPricing,
            effectiveFrom: todayISO(),
            isActive: true,
            createdAt: now,
            updatedAt: now,
          }
        : undefined;

      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: pricingVersioned ? 'Client & pricing updated' : 'Client updated',
        entityType: 'client',
        entityId: clientId,
        entityLabel: updatedClient.channelName,
        details: pricingVersioned
          ? `New package version created (${nextPricing.monthlyVideoTarget} vids @ ₹${(nextPricing.editingRatePaise / 100).toFixed(0)} + ₹${(nextPricing.channelManagementFeePaise / 100).toFixed(0)} mgmt). Previous pricing preserved.`
          : `Updated contact and billing preferences for ${updatedClient.name}.`,
        createdAt: now,
      };

      if (canSyncFirestore()) {
        await updateClientInFirestore({
          client: updatedClient,
          deactivatedPackage,
          newActivePackage,
          activityLog,
        });
      }

      setState((prev) => {
        const mappedPackages = prev.clientPackages.map((p) =>
          deactivatedPackage && p.id === deactivatedPackage.id ? deactivatedPackage : p,
        );
        const nextPackages = pricingVersioned && newActivePackage
          ? prependUnique(mappedPackages, newActivePackage)
          : mappedPackages;

        return {
          ...prev,
          clients: prev.clients.map((c) => (c.id === clientId ? updatedClient : c)),
          clientPackages: nextPackages,
          activityLogs: prependUnique(prev.activityLogs, activityLog).slice(0, 100),
        };
      });

      return { client: updatedClient, pricingVersioned };
    };

    const setClientAccountStatus = async (clientId: string, status: AccountStatus): Promise<void> => {
      const existing = state.clients.find((c) => c.id === clientId);
      if (!existing || existing.accountStatus === status) return;
      const now = new Date().toISOString();
      const updatedClient: Client = {
        ...existing,
        accountStatus: status,
        archivedAt: status === 'archived' ? now : undefined,
        updatedAt: now,
      };
      const actionLabel =
        status === 'archived'
          ? 'Client archived'
          : status === 'paused'
            ? 'Client deactivated'
            : 'Client activated';
      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: actionLabel,
        entityType: 'client',
        entityId: clientId,
        entityLabel: updatedClient.channelName,
        details: `Account status changed from ${existing.accountStatus} to ${status}.`,
        createdAt: now,
      };

      if (canSyncFirestore()) {
        await updateClientStatusInFirestore({ client: updatedClient, activityLog });
      }

      setState((prev) => ({
        ...prev,
        clients: prev.clients.map((c) => (c.id === clientId ? updatedClient : c)),
        activityLogs: [activityLog, ...prev.activityLogs].slice(0, 100),
      }));
    };

    const addVideo = async (input: AddVideoInput): Promise<Video> => {
      const now = new Date().toISOString();
      const pkg = state.clientPackages.find((p) => p.clientId === input.clientId && p.isActive);
      const client = state.clients.find((c) => c.id === input.clientId);
      const initialElig: BillableEligibility = input.billableEligibility ?? 'not_reviewed';
      const video: Video = {
        id: uid('vid'),
        clientId: input.clientId,
        title: input.title.trim(),
        description: input.description.trim(),
        receivedDate: input.receivedDate || todayISO(),
        assignedEditor: input.assignedEditor.trim() || 'Unassigned',
        deadline: input.deadline || format(addDays(new Date(), 3), 'yyyy-MM-dd'),
        durationMinutes: Math.max(0.5, input.durationMinutes || 7),
        editingRatePaise:
          typeof input.editingRatePaise === 'number' && input.editingRatePaise >= 0
            ? Math.round(input.editingRatePaise)
            : (pkg?.editingRatePaise ?? 30000),
        status: 'received',
        billableEligibility: initialElig,
        billableReason: input.billableReason?.trim() || undefined,
        billingNotes: input.billingNotes?.trim() || undefined,
        billingStatus: eligibilityToBillingStatus(initialElig, 'unbilled'),
        revisionCount: 0,
        maxRevisions: 2,
        rawFootageUrl: input.rawFootageUrl?.trim() || undefined,
        referenceUrl: input.referenceUrl?.trim() || undefined,
        finalVideoUrl: input.finalVideoUrl?.trim() || undefined,
        youtubeUrl: input.youtubeUrl?.trim() || undefined,
        scheduledPublishDate: input.scheduledPublishDate || undefined,
        publishedDate: input.publishedDate || undefined,
        internalNotes: input.internalNotes.trim(),
        createdAt: now,
        updatedAt: now,
      };
      const videoLog: VideoActivityLog = {
        id: uid('vlog'),
        videoId: video.id,
        action: 'video_created',
        previousValue: '—',
        newValue: `${VIDEO_STATUS_META.received.label} · ${BILLABLE_ELIGIBILITY_META[initialElig].label}`,
        performedBy: actor(),
        timestamp: now,
        reason: input.billableReason?.trim() || undefined,
      };
      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: 'Video received',
        entityType: 'video',
        entityId: video.id,
        entityLabel: video.title,
        details: `Added for ${client?.channelName ?? 'client'} · Assigned to ${video.assignedEditor}.`,
        createdAt: now,
      };

      if (canSyncFirestore()) {
        await createVideoInFirestore({ video, videoLog, activityLog });
      }

      setState((prev) => ({
        ...prev,
        videos: prependUnique(prev.videos, video),
        videoActivityLogs: prependUnique(prev.videoActivityLogs ?? [], videoLog).slice(0, 300),
        activityLogs: prependUnique(prev.activityLogs, activityLog).slice(0, 100),
      }));
      return video;
    };

    const updateVideo = async (videoId: string, patch: UpdateVideoInput): Promise<void> => {
      const existing = state.videos.find((v) => v.id === videoId);
      if (!existing) throw new Error('Video not found.');
      const now = new Date().toISOString();
      const updated: Video = {
        ...existing,
        ...patch,
        title: patch.title !== undefined ? patch.title.trim() : existing.title,
        description: patch.description !== undefined ? patch.description.trim() : existing.description,
        assignedEditor: patch.assignedEditor !== undefined ? patch.assignedEditor.trim() || 'Unassigned' : existing.assignedEditor,
        rawFootageUrl: patch.rawFootageUrl !== undefined ? patch.rawFootageUrl.trim() || undefined : existing.rawFootageUrl,
        referenceUrl: patch.referenceUrl !== undefined ? patch.referenceUrl.trim() || undefined : existing.referenceUrl,
        finalVideoUrl: patch.finalVideoUrl !== undefined ? patch.finalVideoUrl.trim() || undefined : existing.finalVideoUrl,
        youtubeUrl: patch.youtubeUrl !== undefined ? patch.youtubeUrl.trim() || undefined : existing.youtubeUrl,
        scheduledPublishDate: patch.scheduledPublishDate !== undefined ? patch.scheduledPublishDate || undefined : existing.scheduledPublishDate,
        publishedDate: patch.publishedDate !== undefined ? patch.publishedDate || undefined : existing.publishedDate,
        billingNotes: patch.billingNotes !== undefined ? patch.billingNotes.trim() || undefined : existing.billingNotes,
        internalNotes: patch.internalNotes !== undefined ? patch.internalNotes.trim() : existing.internalNotes,
        updatedAt: now,
      };

      const videoLogs: VideoActivityLog[] = [];
      if (patch.assignedEditor !== undefined && updated.assignedEditor !== existing.assignedEditor) {
        videoLogs.push({
          id: uid('vlog'),
          videoId,
          action: 'editor_assigned',
          previousValue: existing.assignedEditor,
          newValue: updated.assignedEditor,
          performedBy: actor(),
          timestamp: now,
        });
      }
      videoLogs.push({
        id: uid('vlog'),
        videoId,
        action: 'video_edited',
        previousValue: existing.title,
        newValue: updated.title,
        performedBy: actor(),
        timestamp: now,
        reason: 'Updated video metadata/links/notes.',
      });

      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: 'Video edited',
        entityType: 'video',
        entityId: videoId,
        entityLabel: updated.title,
        details: `Updated details for "${updated.title}".`,
        createdAt: now,
      };

      if (canSyncFirestore()) {
        await updateVideoInFirestore({ video: updated, videoLogs, activityLog });
      }

      setState((prev) => ({
        ...prev,
        videos: prev.videos.map((v) => (v.id === videoId ? updated : v)),
        videoActivityLogs: [...videoLogs, ...(prev.videoActivityLogs ?? [])].slice(0, 300),
        activityLogs: [activityLog, ...prev.activityLogs].slice(0, 100),
      }));
    };

    const updateVideoStatus = async (videoId: string, status: VideoStatus): Promise<void> => {
      const existing = state.videos.find((v) => v.id === videoId);
      if (!existing || existing.status === status) return;
      const now = new Date().toISOString();
      const updated: Video = {
        ...existing,
        status,
        editingStartedAt:
          status === 'editing' && !existing.editingStartedAt ? todayISO() : existing.editingStartedAt,
        editingCompletedAt:
          status === 'editing_completed' && !existing.editingCompletedAt
            ? todayISO()
            : existing.editingCompletedAt,
        publishedDate:
          status === 'published' && !existing.publishedDate ? todayISO() : existing.publishedDate,
        // NOTE: Production status changes NEVER alter billableEligibility or billingStatus.
        updatedAt: now,
      };
      const videoLog: VideoActivityLog = {
        id: uid('vlog'),
        videoId,
        action: 'status_changed',
        previousValue: VIDEO_STATUS_META[existing.status].label,
        newValue: VIDEO_STATUS_META[status].label,
        performedBy: actor(),
        timestamp: now,
      };
      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: 'Status updated',
        entityType: 'video',
        entityId: videoId,
        entityLabel: existing.title,
        details: `Moved from ${VIDEO_STATUS_META[existing.status].label} to ${VIDEO_STATUS_META[status].label}.`,
        createdAt: now,
      };

      // Optimistic UI update with rollback on Firestore failure
      const snapshot = existing;
      setState((prev) => ({
        ...prev,
        videos: prev.videos.map((v) => (v.id === videoId ? updated : v)),
        videoActivityLogs: [videoLog, ...(prev.videoActivityLogs ?? [])].slice(0, 300),
        activityLogs: [activityLog, ...prev.activityLogs].slice(0, 100),
      }));

      try {
        if (canSyncFirestore()) {
          // replaceFullDoc ensures cleared scheduledPublishDate/scheduledTime are actually removed in Firestore
          await updateVideoInFirestore({ video: updated, videoLogs: [videoLog], activityLog, replaceFullDoc: true });
          const notifMap: Partial<Record<VideoStatus, { type: 'editing_completed' | 'awaiting_approval' | 'video_scheduled' | 'video_published'; title: string; message: string; linkPath: string }>> = {
            editing_completed: {
              type: 'editing_completed',
              title: 'Editing completed',
              message: `"${existing.title}" has finished editing and is preparing for review.`,
              linkPath: `/portal/videos/${videoId}`,
            },
            awaiting_approval: {
              type: 'awaiting_approval',
              title: 'Video ready for approval',
              message: `"${existing.title}" is awaiting your review and approval.`,
              linkPath: '/portal/approvals',
            },
            scheduled: {
              type: 'video_scheduled',
              title: 'Video scheduled',
              message: `"${existing.title}" has been scheduled for publishing.`,
              linkPath: '/portal/calendar',
            },
            published: {
              type: 'video_published',
              title: 'Video published',
              message: `"${existing.title}" is now live on YouTube.`,
              linkPath: '/portal/published',
            },
          };
          const payload = notifMap[status];
          if (payload) {
            void pushClientNotification({ clientId: existing.clientId, ...payload }).catch(() => {});
          }
        }
      } catch (err) {
        // Rollback UI state on failed write
        setState((prev) => ({
          ...prev,
          videos: prev.videos.map((v) => (v.id === videoId ? snapshot : v)),
        }));
        throw err;
      }
    };

    const updateBillableEligibility = async (
      videoId: string,
      eligibility: BillableEligibility,
      reason: string,
      options?: { isOverride?: boolean },
    ): Promise<void> => {
      const existing = state.videos.find((v) => v.id === videoId);
      if (!existing) throw new Error('Video not found.');
      const trimmedReason = reason.trim();
      if (!trimmedReason) {
        throw new Error('A clear reason is required for every billing eligibility decision.');
      }

      const prevElig = resolveBillableEligibility(existing);
      const nextBillingStatus = eligibilityToBillingStatus(eligibility, existing.billingStatus);
      const now = new Date().toISOString();
      const isOverride =
        Boolean(options?.isOverride) || existing.billingStatus === 'invoiced' || prevElig !== 'not_reviewed';

      const patch: Partial<Video> = {
        billableEligibility: eligibility,
        billableReason: trimmedReason,
        billingOverrideReason: isOverride ? trimmedReason : existing.billingOverrideReason,
        billingStatus: nextBillingStatus,
        updatedAt: now,
      };
      const updated: Video = { ...existing, ...patch };
      const videoLog: VideoActivityLog = {
        id: uid('vlog'),
        videoId,
        action: isOverride ? 'billing_override' : 'eligibility_changed',
        previousValue: BILLABLE_ELIGIBILITY_META[prevElig].label,
        newValue: BILLABLE_ELIGIBILITY_META[eligibility].label,
        performedBy: actor(),
        timestamp: now,
        reason: trimmedReason,
      };
      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: isOverride ? 'Billing override performed' : 'Eligibility updated',
        entityType: 'video',
        entityId: videoId,
        entityLabel: existing.title,
        details: `${BILLABLE_ELIGIBILITY_META[prevElig].label} → ${BILLABLE_ELIGIBILITY_META[eligibility].label}: ${trimmedReason}`,
        createdAt: now,
      };

      if (canSyncFirestore()) {
        await updateVideoEligibilityTx({ videoId, patch, videoLog, activityLog });
      }

      setState((prev) => ({
        ...prev,
        videos: prev.videos.map((v) => (v.id === videoId ? updated : v)),
        videoActivityLogs: [videoLog, ...(prev.videoActivityLogs ?? [])].slice(0, 300),
        activityLogs: [activityLog, ...prev.activityLogs].slice(0, 100),
      }));
    };

    const archiveVideo = async (videoId: string, reason?: string): Promise<void> => {
      const existing = state.videos.find((v) => v.id === videoId);
      if (!existing || existing.archivedAt) return;
      const now = new Date().toISOString();
      const updated: Video = { ...existing, archivedAt: now, updatedAt: now };
      const videoLog: VideoActivityLog = {
        id: uid('vlog'),
        videoId,
        action: 'video_archived',
        previousValue: 'Active',
        newValue: 'Archived',
        performedBy: actor(),
        timestamp: now,
        reason: reason?.trim() || 'Archived by admin.',
      };
      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: 'Video archived',
        entityType: 'video',
        entityId: videoId,
        entityLabel: existing.title,
        details: reason?.trim() || 'Archived while preserving audit and billing history.',
        createdAt: now,
      };
      if (canSyncFirestore()) {
        await updateVideoInFirestore({ video: updated, videoLogs: [videoLog], activityLog });
      }
      setState((prev) => ({
        ...prev,
        videos: prev.videos.map((v) => (v.id === videoId ? updated : v)),
        videoActivityLogs: [videoLog, ...(prev.videoActivityLogs ?? [])].slice(0, 300),
        activityLogs: [activityLog, ...prev.activityLogs].slice(0, 100),
      }));
    };

    const restoreVideo = async (videoId: string): Promise<void> => {
      const existing = state.videos.find((v) => v.id === videoId);
      if (!existing || !existing.archivedAt) return;
      const now = new Date().toISOString();
      const updated: Video = { ...existing, archivedAt: undefined, updatedAt: now };
      const videoLog: VideoActivityLog = {
        id: uid('vlog'),
        videoId,
        action: 'video_restored',
        previousValue: 'Archived',
        newValue: 'Active',
        performedBy: actor(),
        timestamp: now,
      };
      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: 'Video restored',
        entityType: 'video',
        entityId: videoId,
        entityLabel: existing.title,
        details: 'Restored to active production queue.',
        createdAt: now,
      };
      if (canSyncFirestore()) {
        await updateVideoInFirestore({ video: updated, videoLogs: [videoLog], activityLog });
      }
      setState((prev) => ({
        ...prev,
        videos: prev.videos.map((v) => (v.id === videoId ? updated : v)),
        videoActivityLogs: [videoLog, ...(prev.videoActivityLogs ?? [])].slice(0, 300),
        activityLogs: [activityLog, ...prev.activityLogs].slice(0, 100),
      }));
    };

    const addRevision = async (params: {
      videoId: string;
      summary: string;
      setRevisionRequestedStatus?: boolean;
    }): Promise<RevisionRecord> => {
      const existing = state.videos.find((v) => v.id === params.videoId);
      if (!existing) throw new Error('Video not found.');
      const now = new Date().toISOString();
      const existingRevs = state.revisions.filter((r) => r.videoId === params.videoId);
      const nextNum = Math.max(existing.revisionCount, existingRevs.length) + 1;
      const revision: RevisionRecord = {
        id: uid('rev'),
        videoId: params.videoId,
        clientId: existing.clientId,
        revisionNumber: nextNum,
        summary: params.summary.trim(),
        // NEVER auto-charge additional revisions — admin approves explicitly
        isBillableExtra: false,
        extraChargePaise: 0,
        status: 'open',
        requestedAt: now,
      };
      const updatedVideo: Video = {
        ...existing,
        revisionCount: nextNum,
        status: params.setRevisionRequestedStatus ? 'revision_requested' : existing.status,
        updatedAt: now,
      };
      const videoLog: VideoActivityLog = {
        id: uid('vlog'),
        videoId: params.videoId,
        action: 'revision_requested',
        previousValue: `Rev ${existing.revisionCount}/${existing.maxRevisions}`,
        newValue: `Rev ${nextNum}/${existing.maxRevisions}${nextNum > existing.maxRevisions ? ' (Beyond included allowance)' : ''}`,
        performedBy: actor(),
        timestamp: now,
        reason: revision.summary,
      };
      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: 'Revision requested',
        entityType: 'video',
        entityId: params.videoId,
        entityLabel: existing.title,
        details: `Revision #${nextNum}: ${revision.summary}`,
        createdAt: now,
      };

      if (canSyncFirestore()) {
        await saveRevisionInFirestore({ video: updatedVideo, revision, videoLog, activityLog });
      }

      setState((prev) => ({
        ...prev,
        videos: prev.videos.map((v) => (v.id === params.videoId ? updatedVideo : v)),
        revisions: prependUnique(prev.revisions, revision),
        videoActivityLogs: prependUnique(prev.videoActivityLogs ?? [], videoLog).slice(0, 300),
        activityLogs: prependUnique(prev.activityLogs, activityLog).slice(0, 100),
      }));
      return revision;
    };

    const completeRevision = async (params: {
      revisionId: string;
      resolutionNotes: string;
      isBillableExtra?: boolean;
      extraChargePaise?: number;
    }): Promise<void> => {
      const existingRev = state.revisions.find((r) => r.id === params.revisionId);
      if (!existingRev) throw new Error('Revision record not found.');
      const existingVideo = state.videos.find((v) => v.id === existingRev.videoId);
      if (!existingVideo) throw new Error('Parent video not found.');

      const now = new Date().toISOString();
      const approvedExtra = Boolean(params.isBillableExtra) && (params.extraChargePaise ?? 0) > 0;
      const updatedRev: RevisionRecord = {
        ...existingRev,
        status: 'resolved',
        resolutionNotes: params.resolutionNotes.trim() || undefined,
        isBillableExtra: approvedExtra,
        extraChargePaise: approvedExtra ? Math.round(params.extraChargePaise ?? 0) : 0,
        resolvedAt: now,
      };
      const updatedVideo: Video = { ...existingVideo, updatedAt: now };
      const videoLog: VideoActivityLog = {
        id: uid('vlog'),
        videoId: existingRev.videoId,
        action: 'revision_completed',
        previousValue: `Rev #${existingRev.revisionNumber} Pending`,
        newValue: `Rev #${existingRev.revisionNumber} Completed${approvedExtra ? ` (+₹${(updatedRev.extraChargePaise / 100).toFixed(0)} approved)` : ''}`,
        performedBy: actor(),
        timestamp: now,
        reason: params.resolutionNotes.trim() || undefined,
      };
      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: 'Revision completed',
        entityType: 'video',
        entityId: existingRev.videoId,
        entityLabel: existingVideo.title,
        details: `Completed Revision #${existingRev.revisionNumber}${approvedExtra ? ` with approved extra charge ₹${(updatedRev.extraChargePaise / 100).toFixed(0)}.` : '.'}`,
        createdAt: now,
      };

      if (canSyncFirestore()) {
        await saveRevisionInFirestore({ video: updatedVideo, revision: updatedRev, videoLog, activityLog });
        void pushClientNotification({
          clientId: existingVideo.clientId,
          type: 'revision_completed',
          title: `Revision #${existingRev.revisionNumber} completed`,
          message: `Updates for "${existingVideo.title}" are complete.`,
          linkPath: `/portal/videos/${existingVideo.id}`,
        }).catch(() => {});
      }

      setState((prev) => ({
        ...prev,
        videos: prev.videos.map((v) => (v.id === existingVideo.id ? updatedVideo : v)),
        revisions: prev.revisions.map((r) => (r.id === params.revisionId ? updatedRev : r)),
        videoActivityLogs: [videoLog, ...(prev.videoActivityLogs ?? [])].slice(0, 300),
        activityLogs: [activityLog, ...prev.activityLogs].slice(0, 100),
      }));
    };

    const updateVideoBillingStatus = (videoId: string, billingStatus: VideoBillingStatus, reason?: string) => {
      setState((prev) => {
        const existing = prev.videos.find((v) => v.id === videoId);
        if (!existing) return prev;
        const videos = prev.videos.map((v) =>
          v.id === videoId
            ? {
                ...v,
                billingStatus,
                billingOverrideReason: reason?.trim() || v.billingOverrideReason,
                updatedAt: new Date().toISOString(),
              }
            : v,
        );
        return {
          ...prev,
          videos,
          activityLogs: appendLog(
            prev.activityLogs,
            prev.settings.adminName || 'Studio Admin',
            'Billing status updated',
            'video',
            videoId,
            existing.title,
            `Set billing status to ${billingStatus}${reason ? ` (${reason})` : ''}.`,
          ),
        };
      });
    };

    const buildSnapshot = (client: Client | undefined): InvoicePartySnapshot => ({
      businessName: state.settings.businessName || 'Studio Admin',
      email: state.settings.email || '',
      phone: state.settings.phone || '',
      address: state.settings.address || '',
      paymentInstructions: state.settings.paymentInstructions || '',
      clientName: client?.name || '',
      channelName: client?.channelName || '',
      clientEmail: client?.email || '',
      clientPhone: client?.phone || '',
    });

    const createInvoice = async (input: CreateInvoiceInput): Promise<Invoice> => {
      const now = new Date().toISOString();
      const periodStart = input.billingPeriodStart || format(startOfMonth(new Date()), 'yyyy-MM-dd');
      const periodEnd = input.billingPeriodEnd || format(endOfMonth(new Date()), 'yyyy-MM-dd');

      if (input.enforcePeriodUniqueness) {
        const dup = hasDuplicateInvoiceForPeriod(state.invoices, input.clientId, periodStart, periodEnd);
        if (dup) {
          throw new Error(`An active invoice (${dup.invoiceNumber}) already exists for this client and billing period.`);
        }
      }

      const lockedVideoIds = Array.from(
        new Set(
          input.items.flatMap((i) => [...(i.videoIds ?? []), ...(i.videoId ? [i.videoId] : [])]),
        ),
      );
      const lockedRevisionIds = Array.from(
        new Set(input.items.map((i) => i.revisionId).filter(Boolean) as string[]),
      );

      // Duplicate billing check in memory too
      for (const vidId of lockedVideoIds) {
        const vid = state.videos.find((v) => v.id === vidId);
        if (vid && (vid.billingStatus === 'invoiced' || vid.invoicedInvoiceId)) {
          throw new Error(`Video "${vid.title}" is already billed on another invoice.`);
        }
      }

      const seq = state.settings.nextInvoiceSequence;
      const year = new Date().getFullYear();
      let invoiceNumber = `${state.settings.invoicePrefix || 'INV'}-${year}-${seq}`;
      const pkg = state.clientPackages.find((p) => p.clientId === input.clientId && p.isActive);
      const client = state.clients.find((c) => c.id === input.clientId);
      const advancePercent = input.advancePercent ?? pkg?.advancePaymentPercent ?? 50;

      const totals = calculateInvoiceTotals({
        items: input.items,
        discountPaise: input.discountPaise,
        taxRatePercent: input.taxRatePercent,
        advancePercent,
      });

      const invoiceId = uid('inv');
      const invoice: Invoice = {
        id: invoiceId,
        invoiceNumber,
        clientId: input.clientId,
        billingPeriodStart: periodStart,
        billingPeriodEnd: periodEnd,
        issueDate: input.issueDate || todayISO(),
        dueDate: input.dueDate || format(addDays(new Date(), client?.paymentDueDays ?? 7), 'yyyy-MM-dd'),
        status: input.status,
        subtotalPaise: totals.subtotalPaise,
        discountPaise: totals.discountPaise,
        taxRatePercent: input.taxRatePercent,
        taxPaise: totals.taxPaise,
        grandTotalPaise: totals.grandTotalPaise,
        creditsPaise: 0,
        amountPaidPaise: 0,
        balancePaise: totals.grandTotalPaise,
        advancePercent,
        advanceRequiredPaise: totals.advanceRequiredPaise,
        notes: input.notes.trim(),
        snapshot: input.status !== 'draft' ? buildSnapshot(client) : undefined,
        generationKey: buildGenerationKey(input.clientId, periodStart, periodEnd),
        approvedAt: input.status === 'approved' || input.status === 'sent' ? now : undefined,
        sentAt: input.status === 'sent' ? now : undefined,
        createdAt: now,
        updatedAt: now,
      };

      const items: InvoiceItem[] = input.items.map((item) => ({
        id: uid('ii'),
        invoiceId,
        clientId: input.clientId,
        serviceId: item.serviceId,
        videoId: item.videoId,
        videoIds: item.videoIds,
        revisionId: item.revisionId,
        description: item.description.trim(),
        quantity: item.quantity,
        unitPricePaise: item.unitPricePaise,
        lineTotalPaise: calculateLineTotalPaise(item.quantity, item.unitPricePaise),
        createdAt: now,
      }));

      let nextSeq = seq + 1;
      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: `Invoice ${input.status}`,
        entityType: 'invoice',
        entityId: invoiceId,
        entityLabel: invoiceNumber,
        details: `Created for ${client?.channelName ?? 'client'} (${(invoice.grandTotalPaise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}).`,
        createdAt: now,
      };

      if (canSyncFirestore()) {
        const txRes = await createInvoiceInFirestore({
          invoice,
          items,
          lockedVideoIds,
          lockedRevisionIds,
          invoicePrefix: state.settings.invoicePrefix || 'INV',
          activityLog,
        });
        invoiceNumber = txRes.invoiceNumber;
        nextSeq = txRes.nextInvoiceSequence || nextSeq;
      }

      const finalInvoice = { ...invoice, invoiceNumber };
      const finalLog = { ...activityLog, entityLabel: invoiceNumber };

      setState((prev) => ({
        ...prev,
        invoices: prependUnique(prev.invoices, finalInvoice),
        invoiceItems: prependManyUnique(prev.invoiceItems, items),
        videos:
          lockedVideoIds.length > 0
            ? prev.videos.map((v) =>
                lockedVideoIds.includes(v.id)
                  ? { ...v, billingStatus: 'invoiced' as const, invoicedInvoiceId: invoiceId }
                  : v,
              )
            : prev.videos,
        revisions:
          lockedRevisionIds.length > 0
            ? prev.revisions.map((r) =>
                lockedRevisionIds.includes(r.id) ? { ...r, invoicedInvoiceId: invoiceId } : r,
              )
            : prev.revisions,
        settings: {
          ...prev.settings,
          nextInvoiceSequence: nextSeq,
        },
        activityLogs: prependUnique(prev.activityLogs, finalLog).slice(0, 100),
      }));

      return finalInvoice;
    };

    const updateInvoiceStatus = (invoiceId: string, status: Invoice['status']) => {
      const existing = state.invoices.find((i) => i.id === invoiceId);
      if (!existing || existing.status === status) return;
      const client = state.clients.find((c) => c.id === existing.clientId);
      const now = new Date().toISOString();
      const updatedInvoice: Invoice = {
        ...existing,
        status,
        // Freeze immutable pricing/party snapshot when first approved or sent
        snapshot:
          existing.snapshot ??
          (status === 'approved' || status === 'sent' ? buildSnapshot(client) : undefined),
        approvedAt: status === 'approved' && !existing.approvedAt ? now : existing.approvedAt,
        sentAt: status === 'sent' && !existing.sentAt ? now : existing.sentAt,
        updatedAt: now,
      };
      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: 'Invoice status changed',
        entityType: 'invoice',
        entityId: invoiceId,
        entityLabel: existing.invoiceNumber,
        details: `Status updated to ${status.replace('_', ' ')}.`,
        createdAt: now,
      };

      setState((prev) => ({
        ...prev,
        invoices: prev.invoices.map((inv) => (inv.id === invoiceId ? updatedInvoice : inv)),
        activityLogs: [activityLog, ...prev.activityLogs].slice(0, 100),
      }));

      if (canSyncFirestore()) {
        void updateInvoiceStatusInFirestore({ invoice: updatedInvoice, activityLog }).catch((err) => {
          setSyncError(err instanceof Error ? err.message : 'Failed to update invoice in Firestore.');
        });
        if (status === 'sent') {
          void pushClientNotification({
            clientId: existing.clientId,
            type: 'invoice_available',
            title: `New invoice ${existing.invoiceNumber}`,
            message: `Invoice ${existing.invoiceNumber} is now available to view and download.`,
            linkPath: '/portal/invoices',
          }).catch(() => {});
        }
      }
    };

    const cancelInvoice = async (invoiceId: string, reason: string): Promise<void> => {
      const existing = state.invoices.find((i) => i.id === invoiceId);
      if (!existing || existing.status === 'cancelled') return;
      const trimmed = reason.trim();
      if (!trimmed) throw new Error('A cancellation reason is required.');

      const now = new Date().toISOString();
      const updatedInvoice: Invoice = {
        ...existing,
        status: 'cancelled',
        cancellationReason: trimmed,
        cancelledAt: now,
        balancePaise: 0,
        updatedAt: now,
      };
      const unlockedVideoIds = state.videos
        .filter((v) => v.invoicedInvoiceId === invoiceId)
        .map((v) => v.id);
      const unlockedRevisionIds = state.revisions
        .filter((r) => r.invoicedInvoiceId === invoiceId)
        .map((r) => r.id);

      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: 'Invoice cancelled',
        entityType: 'invoice',
        entityId: invoiceId,
        entityLabel: existing.invoiceNumber,
        details: `Cancelled: ${trimmed} (${unlockedVideoIds.length} video(s) unlocked).`,
        createdAt: now,
      };

      if (canSyncFirestore()) {
        await cancelInvoiceTx({
          invoice: updatedInvoice,
          unlockedVideoIds,
          unlockedRevisionIds,
          activityLog,
        });
      }

      setState((prev) => ({
        ...prev,
        invoices: prev.invoices.map((inv) => (inv.id === invoiceId ? updatedInvoice : inv)),
        videos: prev.videos.map((v) =>
          v.invoicedInvoiceId === invoiceId
            ? { ...v, billingStatus: 'eligible' as const, invoicedInvoiceId: undefined }
            : v,
        ),
        revisions: prev.revisions.map((r) =>
          r.invoicedInvoiceId === invoiceId ? { ...r, invoicedInvoiceId: undefined } : r,
        ),
        activityLogs: [activityLog, ...prev.activityLogs].slice(0, 100),
      }));
    };

    const addInvoiceAdjustment = async (params: {
      invoiceId: string;
      type: 'credit' | 'debit';
      amountPaise: number;
      reason: string;
    }): Promise<void> => {
      const existing = state.invoices.find((i) => i.id === params.invoiceId);
      if (!existing) throw new Error('Invoice not found.');
      if (existing.status === 'cancelled') throw new Error('Cannot adjust a cancelled invoice.');
      if (params.amountPaise <= 0) throw new Error('Adjustment amount must be greater than ₹0.');
      const trimmed = params.reason.trim();
      if (!trimmed) throw new Error('Reason is required for every credit/debit adjustment.');

      const now = new Date().toISOString();
      const adjustment: InvoiceAdjustment = {
        id: uid('adj'),
        invoiceId: existing.id,
        clientId: existing.clientId,
        type: params.type,
        amountPaise: Math.round(params.amountPaise),
        reason: trimmed,
        performedBy: actor(),
        createdAt: now,
      };
      const nextAdjustments = [adjustment, ...(state.invoiceAdjustments ?? [])];
      const updatedInvoice = recomputeInvoiceBalance(existing, state.payments, nextAdjustments);

      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: params.type === 'credit' ? 'Credit note added' : 'Debit adjustment added',
        entityType: 'invoice',
        entityId: existing.id,
        entityLabel: existing.invoiceNumber,
        details: `${params.type === 'credit' ? '-' : '+'}₹${(adjustment.amountPaise / 100).toFixed(2)}: ${trimmed}`,
        createdAt: now,
      };

      if (canSyncFirestore()) {
        await addInvoiceAdjustmentTx({ adjustment, updatedInvoice, activityLog });
      }

      setState((prev) => ({
        ...prev,
        invoiceAdjustments: [adjustment, ...(prev.invoiceAdjustments ?? [])],
        invoices: prev.invoices.map((inv) => (inv.id === existing.id ? updatedInvoice : inv)),
        activityLogs: [activityLog, ...prev.activityLogs].slice(0, 100),
      }));
    };

    const recordPayment = (
      input: RecordPaymentInput,
    ): { ok: true; payment: Payment } | { ok: false; error: string } => {
      const normalizedRef = input.transactionRef.trim().toUpperCase();
      if (normalizedRef) {
        const duplicate = state.payments.find(
          (p) => p.transactionRef.trim().toUpperCase() === normalizedRef && p.status !== 'rejected',
        );
        if (duplicate) {
          return {
            ok: false,
            error: `Transaction reference "${input.transactionRef.trim()}" has already been recorded.`,
          };
        }
      }

      const invoice = state.invoices.find((i) => i.id === input.invoiceId);
      if (!invoice) return { ok: false, error: 'Selected invoice not found.' };
      if (invoice.status === 'cancelled') {
        return { ok: false, error: 'Cannot record payment against a cancelled invoice.' };
      }
      if (input.amountPaise <= 0) {
        return { ok: false, error: 'Payment amount must be greater than ₹0.00.' };
      }

      const now = new Date().toISOString();
      const seq = state.settings.nextReceiptSequence ?? 1001;
      const receiptNumber = input.verifyImmediately ? `RCP-${new Date().getFullYear()}-${seq}` : undefined;
      const payment: Payment = {
        id: uid('pay'),
        invoiceId: invoice.id,
        clientId: invoice.clientId,
        amountPaise: Math.round(input.amountPaise),
        method: input.method,
        kind: input.kind,
        status: input.verifyImmediately ? 'verified' : 'pending',
        paymentDate: input.paymentDate || todayISO(),
        transactionRef: input.transactionRef.trim() || `MANUAL-${Date.now().toString().slice(-6)}`,
        notes: input.notes.trim(),
        receiptNumber,
        verifiedAt: input.verifyImmediately ? now : undefined,
        verifiedBy: input.verifyImmediately ? actor() : undefined,
        verificationHistory: [
          {
            id: uid('vh'),
            action: input.verifyImmediately ? 'verified' : 'recorded',
            performedBy: actor(),
            timestamp: now,
            reason: input.verifyImmediately ? 'Recorded and verified immediately.' : 'Recorded as pending verification.',
          },
        ],
        createdAt: now,
        updatedAt: now,
      };

      const nextPayments = [payment, ...state.payments];
      const updatedInvoice = recomputeInvoiceBalance(invoice, nextPayments, state.invoiceAdjustments ?? []);
      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: input.verifyImmediately ? 'Payment verified' : 'Payment logged (pending)',
        entityType: 'payment',
        entityId: payment.id,
        entityLabel: invoice.invoiceNumber,
        details: `${(payment.amountPaise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' })} via ${payment.method.replace('_', ' ').toUpperCase()}.`,
        createdAt: now,
      };

      setState((prev) => ({
        ...prev,
        payments: prependUnique(prev.payments, payment),
        invoices: prev.invoices.map((inv) => (inv.id === invoice.id ? updatedInvoice : inv)),
        settings: input.verifyImmediately
          ? { ...prev.settings, nextReceiptSequence: seq + 1 }
          : prev.settings,
        activityLogs: prependUnique(prev.activityLogs, activityLog).slice(0, 100),
      }));

      if (canSyncFirestore()) {
        void recordPaymentTx({ payment, updatedInvoice, activityLog }).catch((err) => {
          setSyncError(err instanceof Error ? err.message : 'Failed to save payment transaction to Firestore.');
        });
      }

      return { ok: true, payment };
    };

    const verifyPayment = (paymentId: string) => {
      const existing = state.payments.find((p) => p.id === paymentId);
      if (!existing || existing.status === 'verified' || existing.status === 'rejected') return;
      const invoice = state.invoices.find((i) => i.id === existing.invoiceId);
      if (!invoice || invoice.status === 'cancelled') return;

      const now = new Date().toISOString();
      const seq = state.settings.nextReceiptSequence ?? 1001;
      const receiptNumber = existing.receiptNumber || `RCP-${new Date().getFullYear()}-${seq}`;
      const verifiedPayment: Payment = {
        ...existing,
        status: 'verified',
        receiptNumber,
        verifiedAt: now,
        verifiedBy: actor(),
        verificationHistory: [
          {
            id: uid('vh'),
            action: 'verified',
            performedBy: actor(),
            timestamp: now,
            reason: `Verified and issued receipt ${receiptNumber}.`,
          },
          ...(existing.verificationHistory ?? []),
        ],
        updatedAt: now,
      };
      const nextPayments = state.payments.map((p) => (p.id === paymentId ? verifiedPayment : p));
      const updatedInvoice = recomputeInvoiceBalance(invoice, nextPayments, state.invoiceAdjustments ?? []);
      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: 'Payment verified',
        entityType: 'payment',
        entityId: paymentId,
        entityLabel: `${invoice.invoiceNumber} (${receiptNumber})`,
        details: `Verified ${(existing.amountPaise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' })} (Ref: ${existing.transactionRef}).`,
        createdAt: now,
      };

      setState((prev) => ({
        ...prev,
        payments: prev.payments.map((p) => (p.id === paymentId ? verifiedPayment : p)),
        invoices: prev.invoices.map((inv) => (inv.id === existing.invoiceId ? updatedInvoice : inv)),
        settings: { ...prev.settings, nextReceiptSequence: seq + 1 },
        activityLogs: [activityLog, ...prev.activityLogs].slice(0, 100),
      }));

      if (canSyncFirestore()) {
        void verifyPaymentWithReceiptTx({ payment: verifiedPayment, updatedInvoice, activityLog }).catch((err) => {
          setSyncError(err instanceof Error ? err.message : 'Failed to verify payment in Firestore.');
        });
        void pushClientNotification({
          clientId: existing.clientId,
          type: 'payment_verified',
          title: 'Payment verified',
          message: `Your payment of ${(existing.amountPaise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' })} for ${invoice.invoiceNumber} has been verified.`,
          linkPath: '/portal/payments',
        }).catch(() => {});
      }
    };

    const rejectPayment = async (paymentId: string, reason: string): Promise<void> => {
      const existing = state.payments.find((p) => p.id === paymentId);
      if (!existing) throw new Error('Payment record not found.');
      if (existing.status === 'verified') {
        throw new Error('Verified payments cannot be rejected. Record an adjustment or credit note instead.');
      }
      const trimmed = reason.trim();
      if (!trimmed) throw new Error('A reason is required to reject a payment.');
      const invoice = state.invoices.find((i) => i.id === existing.invoiceId);
      const now = new Date().toISOString();
      const rejectedPayment: Payment = {
        ...existing,
        status: 'rejected',
        rejectedAt: now,
        rejectedBy: actor(),
        rejectionReason: trimmed,
        verificationHistory: [
          {
            id: uid('vh'),
            action: 'rejected',
            performedBy: actor(),
            timestamp: now,
            reason: trimmed,
          },
          ...(existing.verificationHistory ?? []),
        ],
        updatedAt: now,
      };
      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: 'Payment rejected',
        entityType: 'payment',
        entityId: paymentId,
        entityLabel: invoice?.invoiceNumber ?? existing.transactionRef,
        details: `Rejected ${(existing.amountPaise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}: ${trimmed}`,
        createdAt: now,
      };

      if (canSyncFirestore()) {
        await rejectPaymentInFirestore({ payment: rejectedPayment, activityLog });
      }
      setState((prev) => ({
        ...prev,
        payments: prev.payments.map((p) => (p.id === paymentId ? rejectedPayment : p)),
        activityLogs: [activityLog, ...prev.activityLogs].slice(0, 100),
      }));
    };

    const recordPaymentReminder = async (params: {
      invoiceId: string;
      clientId: string;
      channel: 'whatsapp' | 'copy';
      message: string;
    }): Promise<void> => {
      const invoice = state.invoices.find((i) => i.id === params.invoiceId);
      const now = new Date().toISOString();
      const reminder: PaymentReminder = {
        id: uid('rem'),
        invoiceId: params.invoiceId,
        clientId: params.clientId,
        channel: params.channel,
        message: params.message,
        sentBy: actor(),
        sentAt: now,
      };
      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: params.channel === 'whatsapp' ? 'WhatsApp reminder opened' : 'Payment reminder copied',
        entityType: 'invoice',
        entityId: params.invoiceId,
        entityLabel: invoice?.invoiceNumber ?? 'Invoice',
        details: `Manual ${params.channel} payment reminder logged.`,
        createdAt: now,
      };
      if (canSyncFirestore()) {
        await recordReminderInFirestore({ reminder, activityLog });
      }
      setState((prev) => ({
        ...prev,
        paymentReminders: [reminder, ...(prev.paymentReminders ?? [])],
        activityLogs: [activityLog, ...prev.activityLogs].slice(0, 100),
      }));
    };

    const updateSettings = (patch: Partial<StudioSettings>) => {
      const nextSettings: StudioSettings = { ...state.settings, ...patch };
      const now = new Date().toISOString();
      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: 'Settings updated',
        entityType: 'settings',
        entityId: 'studio-settings',
        entityLabel: nextSettings.businessName,
        details: 'Updated studio billing or profile preferences.',
        createdAt: now,
      };

      setState((prev) => ({
        ...prev,
        settings: nextSettings,
        activityLogs: [activityLog, ...prev.activityLogs].slice(0, 100),
      }));

      if (canSyncFirestore()) {
        void saveSettingsInFirestore({ settings: nextSettings, activityLog }).catch((err) => {
          setSyncError(err instanceof Error ? err.message : 'Failed to save settings to Firestore.');
        });
      }
    };

    const initializeDefaultServices = async () => {
      const defaults = createEmptyState(false).services;
      if (canSyncFirestore()) {
        await seedDefaultServicesToFirestore(defaults);
      }
      setState((prev) => ({ ...prev, services: defaults }));
    };

    const updateServiceDefaultPrice = async (serviceId: string, pricePaise: number) => {
      const existing = state.services.find((s) => s.id === serviceId);
      if (!existing) throw new Error('Service not found.');
      const now = new Date().toISOString();
      const updatedSrv = {
        ...existing,
        defaultPricePaise: Math.max(0, Math.round(pricePaise)),
        updatedAt: now,
      };
      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: 'Default pricing updated',
        entityType: 'service',
        entityId: serviceId,
        entityLabel: existing.name,
        details: `Catalog default updated to ₹${(updatedSrv.defaultPricePaise / 100).toFixed(2)}. Historical client packages & issued invoices unchanged.`,
        createdAt: now,
      };
      if (canSyncFirestore()) {
        await seedDefaultServicesToFirestore([updatedSrv]);
      }
      setState((prev) => ({
        ...prev,
        services: prev.services.map((s) => (s.id === serviceId ? updatedSrv : s)),
        activityLogs: [activityLog, ...prev.activityLogs].slice(0, 100),
      }));
    };

    const scheduleVideo = async (input: ScheduleVideoInput): Promise<void> => {
      const existing = state.videos.find((v) => v.id === input.videoId);
      if (!existing) throw new Error('Video not found.');
      if (existing.status !== 'approved' && existing.status !== 'scheduled') {
        throw new Error('Only Approved videos can be newly scheduled.');
      }

      const now = new Date().toISOString();
      const isReschedule = existing.status === 'scheduled' && Boolean(existing.scheduledPublishDate);
      const historyEntry: ScheduleHistoryEntry = {
        id: uid('sh'),
        action: input.conflictResolutionReason
          ? 'conflict_resolved'
          : isReschedule
            ? 'rescheduled'
            : 'scheduled',
        previousDate: existing.scheduledPublishDate,
        previousTime: existing.scheduledTime,
        newDate: input.scheduledPublishDate,
        newTime: input.scheduledTime,
        performedBy: actor(),
        timestamp: now,
        reason: input.conflictResolutionReason?.trim() || undefined,
      };
      const updated: Video = {
        ...existing,
        status: 'scheduled',
        scheduledPublishDate: input.scheduledPublishDate,
        scheduledTime: input.scheduledTime || '18:00',
        timezone: input.timezone || 'Asia/Kolkata',
        publishingNotes: input.publishingNotes?.trim() || undefined,
        youtubeTitle: input.youtubeTitle?.trim() || undefined,
        youtubeDescription: input.youtubeDescription?.trim() || undefined,
        thumbnailUrl: input.thumbnailUrl?.trim() || undefined,
        scheduleHistory: [historyEntry, ...(existing.scheduleHistory ?? [])],
        updatedAt: now,
      };
      const videoLogs: VideoActivityLog[] = [
        {
          id: uid('vlog'),
          videoId: existing.id,
          action: isReschedule ? 'schedule_changed' : 'schedule_created',
          previousValue: existing.scheduledPublishDate
            ? `${existing.scheduledPublishDate} ${existing.scheduledTime || ''}`.trim()
            : 'Unscheduled',
          newValue: `${updated.scheduledPublishDate} ${updated.scheduledTime} (${updated.timezone})`,
          performedBy: actor(),
          timestamp: now,
          reason: input.conflictResolutionReason?.trim() || undefined,
        },
      ];
      if (input.conflictResolutionReason?.trim()) {
        videoLogs.push({
          id: uid('vlog'),
          videoId: existing.id,
          action: 'conflict_resolved',
          previousValue: existing.scheduledPublishDate || '—',
          newValue: `${updated.scheduledPublishDate} ${updated.scheduledTime}`,
          performedBy: actor(),
          timestamp: now,
          reason: input.conflictResolutionReason.trim(),
        });
      }
      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: isReschedule ? 'Schedule updated' : 'Video scheduled',
        entityType: 'video',
        entityId: existing.id,
        entityLabel: existing.title,
        details: `Scheduled for ${updated.scheduledPublishDate} at ${updated.scheduledTime} (${updated.timezone}).`,
        createdAt: now,
      };

      const snapshot = existing;
      setState((prev) => ({
        ...prev,
        videos: prev.videos.map((v) => (v.id === existing.id ? updated : v)),
        videoActivityLogs: [...videoLogs, ...(prev.videoActivityLogs ?? [])].slice(0, 300),
        activityLogs: [activityLog, ...prev.activityLogs].slice(0, 100),
      }));

      try {
        if (canSyncFirestore()) {
          await updateVideoInFirestore({ video: updated, videoLogs, activityLog });
          void pushClientNotification({
            clientId: existing.clientId,
            type: 'video_scheduled',
            title: isReschedule ? 'Upload rescheduled' : 'Upload scheduled',
            message: `"${existing.title}" is scheduled for ${updated.scheduledPublishDate} at ${updated.scheduledTime}.`,
            linkPath: '/portal/calendar',
          }).catch(() => {});
        }
      } catch (err) {
        setState((prev) => ({
          ...prev,
          videos: prev.videos.map((v) => (v.id === existing.id ? snapshot : v)),
        }));
        throw err;
      }
    };

    const rescheduleVideo = async (params: {
      videoId: string;
      newDate: string;
      newTime?: string;
      reason?: string;
      conflictResolved?: boolean;
    }): Promise<void> => {
      const existing = state.videos.find((v) => v.id === params.videoId);
      if (!existing) throw new Error('Video not found.');
      const nextTime = params.newTime || existing.scheduledTime || '18:00';
      if (existing.scheduledPublishDate === params.newDate && (existing.scheduledTime || '18:00') === nextTime) {
        return;
      }
      await scheduleVideo({
        videoId: existing.id,
        scheduledPublishDate: params.newDate,
        scheduledTime: nextTime,
        timezone: existing.timezone || 'Asia/Kolkata',
        publishingNotes: existing.publishingNotes,
        youtubeTitle: existing.youtubeTitle,
        youtubeDescription: existing.youtubeDescription,
        thumbnailUrl: existing.thumbnailUrl,
        conflictResolutionReason: params.conflictResolved
          ? params.reason || 'Confirmed rescheduling despite conflict warning.'
          : params.reason,
      });
    };

    const cancelVideoSchedule = async (videoId: string, reason?: string): Promise<void> => {
      const existing = state.videos.find((v) => v.id === videoId);
      if (!existing) throw new Error('Video not found.');
      const now = new Date().toISOString();
      const historyEntry: ScheduleHistoryEntry = {
        id: uid('sh'),
        action: 'cancelled',
        previousDate: existing.scheduledPublishDate,
        previousTime: existing.scheduledTime,
        performedBy: actor(),
        timestamp: now,
        reason: reason?.trim() || 'Schedule cancelled by admin.',
      };
      const updated: Video = {
        ...existing,
        status: 'approved',
        scheduledPublishDate: undefined,
        scheduledTime: undefined,
        scheduleHistory: [historyEntry, ...(existing.scheduleHistory ?? [])],
        updatedAt: now,
      };
      const videoLog: VideoActivityLog = {
        id: uid('vlog'),
        videoId,
        action: 'schedule_cancelled',
        previousValue: existing.scheduledPublishDate
          ? `${existing.scheduledPublishDate} ${existing.scheduledTime || ''}`.trim()
          : 'Scheduled',
        newValue: 'Unscheduled (returned to Approved)',
        performedBy: actor(),
        timestamp: now,
        reason: reason?.trim() || 'Schedule cancelled; video retained.',
      };
      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: 'Schedule cancelled',
        entityType: 'video',
        entityId: videoId,
        entityLabel: existing.title,
        details: 'Upload schedule cancelled. Video retained as Approved.',
        createdAt: now,
      };
      const snapshot = existing;
      setState((prev) => ({
        ...prev,
        videos: prev.videos.map((v) => (v.id === videoId ? updated : v)),
        videoActivityLogs: [videoLog, ...(prev.videoActivityLogs ?? [])].slice(0, 300),
        activityLogs: [activityLog, ...prev.activityLogs].slice(0, 100),
      }));
      try {
        if (canSyncFirestore()) {
          // replaceFullDoc ensures cleared scheduledPublishDate/scheduledTime are actually removed in Firestore
          await updateVideoInFirestore({ video: updated, videoLogs: [videoLog], activityLog, replaceFullDoc: true });
        }
      } catch (err) {
        setState((prev) => ({
          ...prev,
          videos: prev.videos.map((v) => (v.id === videoId ? snapshot : v)),
        }));
        throw err;
      }
    };

    const markVideoPublished = async (videoId: string, youtubeUrl?: string): Promise<void> => {
      const existing = state.videos.find((v) => v.id === videoId);
      if (!existing) throw new Error('Video not found.');
      const now = new Date().toISOString();
      const pubDate = todayISO();
      const historyEntry: ScheduleHistoryEntry = {
        id: uid('sh'),
        action: 'published',
        previousDate: existing.scheduledPublishDate,
        previousTime: existing.scheduledTime,
        newDate: pubDate,
        performedBy: actor(),
        timestamp: now,
      };
      const updated: Video = {
        ...existing,
        status: 'published',
        publishedDate: pubDate,
        youtubeUrl: youtubeUrl?.trim() || existing.youtubeUrl,
        scheduleHistory: [historyEntry, ...(existing.scheduleHistory ?? [])],
        updatedAt: now,
      };
      const videoLog: VideoActivityLog = {
        id: uid('vlog'),
        videoId,
        action: 'video_published',
        previousValue: VIDEO_STATUS_META[existing.status].label,
        newValue: `Published (${pubDate})`,
        performedBy: actor(),
        timestamp: now,
      };
      const activityLog: ActivityLog = {
        id: uid('act'),
        actorName: actor(),
        action: 'Video published',
        entityType: 'video',
        entityId: videoId,
        entityLabel: existing.title,
        details: `Marked published on ${pubDate}.`,
        createdAt: now,
      };
      const snapshot = existing;
      setState((prev) => ({
        ...prev,
        videos: prev.videos.map((v) => (v.id === videoId ? updated : v)),
        videoActivityLogs: [videoLog, ...(prev.videoActivityLogs ?? [])].slice(0, 300),
        activityLogs: [activityLog, ...prev.activityLogs].slice(0, 100),
      }));
      try {
        if (canSyncFirestore()) {
          // replaceFullDoc ensures cleared scheduledPublishDate/scheduledTime are actually removed in Firestore
          await updateVideoInFirestore({ video: updated, videoLogs: [videoLog], activityLog, replaceFullDoc: true });
          void pushClientNotification({
            clientId: existing.clientId,
            type: 'video_published',
            title: 'Video published',
            message: `"${existing.title}" is now live on YouTube.`,
            linkPath: '/portal/published',
          }).catch(() => {});
        }
      } catch (err) {
        setState((prev) => ({
          ...prev,
          videos: prev.videos.map((v) => (v.id === videoId ? snapshot : v)),
        }));
        throw err;
      }
    };

    const resetDemoData = () => setState(createDemoSeedState());
    const clearToEmptyWorkspace = () => setState(createEmptyState(false));
    const loadDemoData = () => setState(createDemoSeedState());

    return {
      state,
      firebaseConfigured: isFirebaseConfigured,
      syncStatus,
      syncError,
      authReady,
      isAuthenticated,
      clientsLoading,
      clientsError,
      refreshClients,
      initializeDefaultServices,
      updateServiceDefaultPrice,
      addClient,
      updateClient,
      setClientAccountStatus,
      addVideo,
      updateVideo,
      updateVideoStatus,
      updateVideoBillingStatus,
      updateBillableEligibility,
      archiveVideo,
      restoreVideo,
      scheduleVideo,
      rescheduleVideo,
      cancelVideoSchedule,
      markVideoPublished,
      addRevision,
      completeRevision,
      createInvoice,
      updateInvoiceStatus,
      cancelInvoice,
      addInvoiceAdjustment,
      recordPayment,
      verifyPayment,
      rejectPayment,
      recordPaymentReminder,
      updateSettings,
      resetDemoData,
      clearToEmptyWorkspace,
      loadDemoData,
    };
  }, [state, syncStatus, syncError, authReady, isAuthenticated, clientsLoading, clientsError]);

  return <DataStoreContext.Provider value={value}>{children}</DataStoreContext.Provider>;
}

export function useDataStore() {
  const ctx = useContext(DataStoreContext);
  if (!ctx) throw new Error('useDataStore must be used inside DataStoreProvider');
  return ctx;
}
