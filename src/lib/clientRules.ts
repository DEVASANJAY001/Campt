import type { AccountStatus, Client, ClientPackage, Invoice, StudioState } from '../types/domain';
import { getEffectiveInvoiceStatus } from '../store/selectors';

export type ClientPaymentStatus = 'paid' | 'partially_paid' | 'pending' | 'overdue' | 'no_invoices';

export interface ClientFormValues {
  name: string;
  channelName: string;
  email: string;
  phone: string;
  youtubeChannelUrl: string;
  serviceStartDate: string;
  billingCycleStartDay: string;
  paymentDueDays: string;
  monthlyVideoTarget: string;
  editingRateRupees: string;
  channelManagementFeeRupees: string;
  advancePaymentPercent: string;
  serviceRateOverridesRupees: Record<string, string>;
  notes: string;
}

export interface ClientValidationErrors {
  [field: string]: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidUrlOptional(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateClientForm(values: ClientFormValues): ClientValidationErrors {
  const errors: ClientValidationErrors = {};

  if (!values.name.trim()) {
    errors.name = 'Client name is required.';
  } else if (values.name.trim().length < 2) {
    errors.name = 'Client name must be at least 2 characters.';
  }

  if (!values.channelName.trim()) {
    errors.channelName = 'Company or YouTube channel name is required.';
  }

  if (!values.email.trim()) {
    errors.email = 'Email address is required.';
  } else if (!EMAIL_RE.test(values.email.trim())) {
    errors.email = 'Enter a valid email address (e.g. creator@channel.in).';
  }

  const digitsOnly = values.phone.replace(/\D/g, '');
  if (!values.phone.trim()) {
    errors.phone = 'Phone number is required.';
  } else if (digitsOnly.length < 7 || digitsOnly.length > 15) {
    errors.phone = 'Enter a valid phone number (7–15 digits).';
  }

  if (!isValidUrlOptional(values.youtubeChannelUrl)) {
    errors.youtubeChannelUrl = 'Enter a valid URL starting with https:// or http://.';
  }

  if (!values.serviceStartDate) {
    errors.serviceStartDate = 'Service start date is required.';
  }

  const cycleDay = Number(values.billingCycleStartDay);
  if (!Number.isInteger(cycleDay) || cycleDay < 1 || cycleDay > 28) {
    errors.billingCycleStartDay = 'Billing cycle day must be a whole number from 1 to 28.';
  }

  const dueDays = Number(values.paymentDueDays);
  if (!Number.isInteger(dueDays) || dueDays < 1 || dueDays > 90) {
    errors.paymentDueDays = 'Payment due days must be between 1 and 90.';
  }

  const target = Number(values.monthlyVideoTarget);
  if (!Number.isInteger(target) || target < 1 || target > 200) {
    errors.monthlyVideoTarget = 'Monthly video target must be a whole number between 1 and 200.';
  }

  const editRate = Number(values.editingRateRupees);
  if (values.editingRateRupees.trim() === '' || !Number.isFinite(editRate) || editRate < 0) {
    errors.editingRateRupees = 'Editing rate must be ₹0 or higher.';
  }

  const mgmtFee = Number(values.channelManagementFeeRupees);
  if (values.channelManagementFeeRupees.trim() === '' || !Number.isFinite(mgmtFee) || mgmtFee < 0) {
    errors.channelManagementFeeRupees = 'Management fee must be ₹0 or higher.';
  }

  const adv = Number(values.advancePaymentPercent);
  if (values.advancePaymentPercent.trim() === '' || !Number.isFinite(adv) || adv < 0 || adv > 100) {
    errors.advancePaymentPercent = 'Advance percentage must be between 0% and 100%.';
  }

  for (const [serviceId, val] of Object.entries(values.serviceRateOverridesRupees)) {
    if (val.trim() === '') continue;
    const num = Number(val);
    if (!Number.isFinite(num) || num < 0) {
      errors[`override_${serviceId}`] = 'Override rate must be ₹0 or higher.';
    }
  }

  return errors;
}

export interface PackagePricingSnapshot {
  monthlyVideoTarget: number;
  editingRatePaise: number;
  channelManagementFeePaise: number;
  advancePaymentPercent: number;
  serviceRateOverrides: Record<string, number>;
}

/**
 * Checks whether any commercial/pricing field changed compared to the active package.
 * When true, a new ClientPackage version must be inserted so historical pricing is preserved.
 */
export function hasPackagePricingChanged(
  previous: ClientPackage | undefined,
  next: PackagePricingSnapshot,
): boolean {
  if (!previous) return true;
  if (previous.monthlyVideoTarget !== next.monthlyVideoTarget) return true;
  if (previous.editingRatePaise !== next.editingRatePaise) return true;
  if (previous.channelManagementFeePaise !== next.channelManagementFeePaise) return true;
  if (previous.advancePaymentPercent !== next.advancePaymentPercent) return true;

  const prevKeys = Object.keys(previous.serviceRateOverrides ?? {}).sort();
  const nextKeys = Object.keys(next.serviceRateOverrides ?? {}).sort();
  if (prevKeys.length !== nextKeys.length) return true;
  for (let i = 0; i < prevKeys.length; i++) {
    const k = prevKeys[i];
    if (k !== nextKeys[i]) return true;
    if (previous.serviceRateOverrides[k] !== next.serviceRateOverrides[k]) return true;
  }
  return false;
}

export function getClientPaymentStatus(invoices: Invoice[]): ClientPaymentStatus {
  const issued = invoices.filter((i) => i.status !== 'cancelled' && i.status !== 'draft');
  if (issued.length === 0) return 'no_invoices';
  const effectiveStatuses = issued.map((i) => getEffectiveInvoiceStatus(i));
  if (effectiveStatuses.includes('overdue')) return 'overdue';
  if (effectiveStatuses.includes('partially_paid')) return 'partially_paid';
  if (effectiveStatuses.includes('sent') || effectiveStatuses.includes('approved')) return 'pending';
  return 'paid';
}

export const CLIENT_PAYMENT_STATUS_META: Record<
  ClientPaymentStatus,
  { label: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral' }
> = {
  paid: { label: 'Paid', tone: 'success' },
  partially_paid: { label: 'Partial', tone: 'warning' },
  pending: { label: 'Pending', tone: 'info' },
  overdue: { label: 'Overdue', tone: 'danger' },
  no_invoices: { label: 'No Invoices', tone: 'neutral' },
};

export interface ClientListRow {
  client: Client;
  activePackage: ClientPackage | undefined;
  monthlyBillingPaise: number;
  videosCompletedThisMonth: number;
  videosTotalThisMonth: number;
  paymentStatus: ClientPaymentStatus;
  outstandingPaise: number;
}

export type ClientSortField = 'channel' | 'name' | 'billing' | 'videos' | 'status' | 'createdAt';
export type SortDirection = 'asc' | 'desc';

export function buildClientListRows(state: StudioState, monthKey: string): ClientListRow[] {
  const pkgByClient = new Map<string, ClientPackage>();
  for (const pkg of state.clientPackages) {
    if (pkg.isActive) pkgByClient.set(pkg.clientId, pkg);
  }

  return state.clients.map((client) => {
    const activePackage = pkgByClient.get(client.id);
    const monthlyBillingPaise = activePackage
      ? activePackage.monthlyVideoTarget * activePackage.editingRatePaise +
        activePackage.channelManagementFeePaise
      : 0;

    const clientVideosThisMonth = state.videos.filter(
      (v) => v.clientId === client.id && v.receivedDate.startsWith(monthKey),
    );
    const videosCompletedThisMonth = clientVideosThisMonth.filter(
      (v) => v.status === 'approved' || v.status === 'scheduled' || v.status === 'published',
    ).length;

    const clientInvoices = state.invoices.filter((i) => i.clientId === client.id);
    const paymentStatus = getClientPaymentStatus(clientInvoices);
    const outstandingPaise = clientInvoices
      .filter((i) => {
        const eff = getEffectiveInvoiceStatus(i);
        return eff !== 'cancelled' && eff !== 'draft' && eff !== 'paid';
      })
      .reduce((sum, i) => sum + i.balancePaise, 0);

    return {
      client,
      activePackage,
      monthlyBillingPaise,
      videosCompletedThisMonth,
      videosTotalThisMonth: clientVideosThisMonth.length,
      paymentStatus,
      outstandingPaise,
    };
  });
}

export function filterAndSortClientRows(
  rows: ClientListRow[],
  options: {
    search: string;
    statusFilter: 'all' | AccountStatus | 'inactive';
    paymentFilter: 'all' | ClientPaymentStatus;
    sortField: ClientSortField;
    sortDir: SortDirection;
  },
): ClientListRow[] {
  const q = options.search.trim().toLowerCase();

  const filtered = rows.filter((row) => {
    const { client, paymentStatus } = row;
    if (q) {
      const hit =
        client.name.toLowerCase().includes(q) ||
        client.email.toLowerCase().includes(q) ||
        client.channelName.toLowerCase().includes(q) ||
        client.youtubeChannelUrl.toLowerCase().includes(q) ||
        client.phone.toLowerCase().includes(q);
      if (!hit) return false;
    }

    if (options.statusFilter === 'inactive') {
      if (client.accountStatus === 'active') return false;
    } else if (options.statusFilter !== 'all' && client.accountStatus !== options.statusFilter) {
      return false;
    }

    if (options.paymentFilter !== 'all' && paymentStatus !== options.paymentFilter) {
      return false;
    }

    return true;
  });

  const dir = options.sortDir === 'asc' ? 1 : -1;
  return [...filtered].sort((a, b) => {
    switch (options.sortField) {
      case 'channel':
        return a.client.channelName.localeCompare(b.client.channelName) * dir;
      case 'name':
        return a.client.name.localeCompare(b.client.name) * dir;
      case 'billing':
        return (a.monthlyBillingPaise - b.monthlyBillingPaise) * dir;
      case 'videos':
        return (a.videosCompletedThisMonth - b.videosCompletedThisMonth) * dir;
      case 'status':
        return a.client.accountStatus.localeCompare(b.client.accountStatus) * dir;
      case 'createdAt':
      default:
        return a.client.createdAt.localeCompare(b.client.createdAt) * dir;
    }
  });
}

export function paginateItems<T>(items: T[], page: number, pageSize: number) {
  const safePageSize = Math.max(1, pageSize);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (currentPage - 1) * safePageSize;
  const endIdx = Math.min(startIdx + safePageSize, totalItems);
  return {
    items: items.slice(startIdx, endIdx),
    currentPage,
    totalPages,
    totalItems,
    startNumber: totalItems === 0 ? 0 : startIdx + 1,
    endNumber: endIdx,
  };
}
