import { format, subMonths } from 'date-fns';
import { currentMonthKey, formatMonthShort, isDateOverdue } from '../lib/dates';
import type { Client, ClientPackage, Invoice, StudioState, Video, VideoStatus } from '../types/domain';
import { VIDEO_STATUS_META } from '../types/domain';

export interface DashboardMetrics {
  activeClients: number;
  videosReceivedThisMonth: number;
  videosEditing: number;
  videosAwaitingApproval: number;
  videosPublished: number;
  upcomingScheduled: number;
  monthlyBilledPaise: number;
  monthlyCollectedPaise: number;
  pendingPaymentsPaise: number;
  overdueInvoicesCount: number;
  overdueAmountPaise: number;
  draftInvoicesCount: number;
}

export function getEffectiveInvoiceStatus(invoice: Invoice): Invoice['status'] {
  if (invoice.status === 'cancelled' || invoice.status === 'paid' || invoice.status === 'draft') {
    return invoice.status;
  }
  if (invoice.balancePaise > 0 && isDateOverdue(invoice.dueDate)) {
    return 'overdue';
  }
  return invoice.status;
}

export function selectDashboardMetrics(state: StudioState, monthKey = currentMonthKey()): DashboardMetrics {
  const activeClients = state.clients.filter((c) => c.accountStatus === 'active').length;

  const videosReceivedThisMonth = state.videos.filter((v) => v.receivedDate.startsWith(monthKey)).length;
  const videosEditing = state.videos.filter(
    (v) => v.status === 'editing' || v.status === 'revision_requested',
  ).length;
  const videosAwaitingApproval = state.videos.filter(
    (v) => v.status === 'awaiting_approval' || v.status === 'editing_completed',
  ).length;
  const videosPublished = state.videos.filter((v) => v.status === 'published').length;
  const upcomingScheduled = state.videos.filter((v) => v.status === 'scheduled').length;

  const monthlyInvoices = state.invoices.filter(
    (inv) => inv.status !== 'cancelled' && inv.issueDate.startsWith(monthKey),
  );
  const monthlyBilledPaise = monthlyInvoices
    .filter((inv) => inv.status !== 'draft')
    .reduce((sum, inv) => sum + inv.grandTotalPaise, 0);

  const monthlyCollectedPaise = state.payments
    .filter((p) => p.status === 'verified' && p.paymentDate.startsWith(monthKey))
    .reduce((sum, p) => sum + p.amountPaise, 0);

  const openInvoices = state.invoices.filter((inv) => {
    const eff = getEffectiveInvoiceStatus(inv);
    return eff !== 'cancelled' && eff !== 'paid' && eff !== 'draft' && inv.balancePaise > 0;
  });

  const pendingPaymentsPaise = openInvoices.reduce((sum, inv) => sum + inv.balancePaise, 0);
  const overdueInvoices = openInvoices.filter((inv) => getEffectiveInvoiceStatus(inv) === 'overdue');
  const overdueInvoicesCount = overdueInvoices.length;
  const overdueAmountPaise = overdueInvoices.reduce((sum, inv) => sum + inv.balancePaise, 0);
  const draftInvoicesCount = state.invoices.filter((inv) => inv.status === 'draft').length;

  return {
    activeClients,
    videosReceivedThisMonth,
    videosEditing,
    videosAwaitingApproval,
    videosPublished,
    upcomingScheduled,
    monthlyBilledPaise,
    monthlyCollectedPaise,
    pendingPaymentsPaise,
    overdueInvoicesCount,
    overdueAmountPaise,
    draftInvoicesCount,
  };
}

export interface MonthlyRevenuePoint {
  monthKey: string;
  label: string;
  billedRupees: number;
  collectedRupees: number;
  billedPaise: number;
  collectedPaise: number;
}

export function selectMonthlyRevenueSeries(state: StudioState, months = 6): MonthlyRevenuePoint[] {
  const result: MonthlyRevenuePoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const key = format(subMonths(new Date(), i), 'yyyy-MM');
    const billedPaise = state.invoices
      .filter((inv) => inv.status !== 'cancelled' && inv.status !== 'draft' && inv.issueDate.startsWith(key))
      .reduce((sum, inv) => sum + inv.grandTotalPaise, 0);
    const collectedPaise = state.payments
      .filter((p) => p.status === 'verified' && p.paymentDate.startsWith(key))
      .reduce((sum, p) => sum + p.amountPaise, 0);

    result.push({
      monthKey: key,
      label: formatMonthShort(key),
      billedPaise,
      collectedPaise,
      billedRupees: Math.round(billedPaise / 100),
      collectedRupees: Math.round(collectedPaise / 100),
    });
  }
  return result;
}

export interface ProductionStagePoint {
  status: VideoStatus;
  label: string;
  count: number;
  fill: string;
}

const STAGE_COLORS: Record<VideoStatus, string> = {
  received: '#64748b',
  editing: '#2563eb',
  editing_completed: '#3b82f6',
  awaiting_approval: '#d97706',
  revision_requested: '#dc2626',
  approved: '#16a34a',
  scheduled: '#0284c7',
  published: '#15803d',
};

export function selectProductionBreakdown(state: StudioState): ProductionStagePoint[] {
  const counts = new Map<VideoStatus, number>();
  for (const v of state.videos) {
    counts.set(v.status, (counts.get(v.status) ?? 0) + 1);
  }
  return (Object.keys(VIDEO_STATUS_META) as VideoStatus[])
    .sort((a, b) => VIDEO_STATUS_META[a].order - VIDEO_STATUS_META[b].order)
    .map((status) => ({
      status,
      label: VIDEO_STATUS_META[status].shortLabel,
      count: counts.get(status) ?? 0,
      fill: STAGE_COLORS[status],
    }));
}

export function selectClientMap(state: StudioState): Map<string, Client> {
  return new Map(state.clients.map((c) => [c.id, c]));
}

export function selectActivePackageMap(state: StudioState): Map<string, ClientPackage> {
  const map = new Map<string, ClientPackage>();
  for (const pkg of state.clientPackages) {
    if (pkg.isActive) map.set(pkg.clientId, pkg);
  }
  return map;
}

export function selectUpcomingDeadlines(state: StudioState, limit = 6): Video[] {
  return state.videos
    .filter((v) => v.status !== 'published')
    .sort((a, b) => a.deadline.localeCompare(b.deadline))
    .slice(0, limit);
}

export function selectRecentInvoices(state: StudioState, limit = 6): Invoice[] {
  return [...state.invoices]
    .sort((a, b) => b.issueDate.localeCompare(a.issueDate) || b.invoiceNumber.localeCompare(a.invoiceNumber))
    .slice(0, limit);
}

export function selectClientMonthlyBillingPaise(clientId: string, state: StudioState): number {
  const pkg = state.clientPackages.find((p) => p.clientId === clientId && p.isActive);
  if (!pkg) return 0;
  return pkg.monthlyVideoTarget * pkg.editingRatePaise + pkg.channelManagementFeePaise;
}
