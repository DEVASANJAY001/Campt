import { addMonths, endOfMonth, format, parseISO, subDays } from 'date-fns';
import { calculateInvoiceTotals, calculateLineTotalPaise } from './money';
import { resolveBillableEligibility } from './videoRules';
import type {
  Client,
  ClientPackage,
  Invoice,
  InvoiceAdjustment,
  Payment,
  RevisionRecord,
  StudioState,
  Video,
} from '../types/domain';
import { getEffectiveInvoiceStatus } from '../store/selectors';

/**
 * Computes a client's billing period containing `anchorDate` based on `billingCycleStartDay`.
 * E.g. cycle day 5 with anchor 2026-12-20 → 2026-12-05 to 2027-01-04.
 * E.g. cycle day 1 with anchor 2026-12-20 → 2026-12-01 to 2026-12-31.
 */
export function computeClientBillingPeriod(
  billingCycleStartDay: number,
  anchorDate: Date = new Date(),
): { start: string; end: string } {
  const safeDay = Math.min(28, Math.max(1, Math.round(billingCycleStartDay || 1)));
  if (safeDay === 1) {
    const start = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
    return {
      start: format(start, 'yyyy-MM-dd'),
      end: format(endOfMonth(start), 'yyyy-MM-dd'),
    };
  }

  let start = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), safeDay);
  if (anchorDate.getDate() < safeDay) {
    start = addMonths(start, -1);
  }
  const nextStart = addMonths(start, 1);
  const end = subDays(nextStart, 1);
  return {
    start: format(start, 'yyyy-MM-dd'),
    end: format(end, 'yyyy-MM-dd'),
  };
}

/**
 * Selects the historical package pricing applicable to the given billing period.
 * Falls back to the active package only if no period-overlapping version exists.
 */
export function selectPackageForPeriod(
  packages: ClientPackage[],
  clientId: string,
  periodStart: string,
  periodEnd: string,
): ClientPackage | undefined {
  const clientPkgs = packages.filter((p) => p.clientId === clientId);
  const overlapping = clientPkgs
    .filter((p) => {
      const startsBeforeEnd = p.effectiveFrom <= periodEnd;
      const endsAfterStart = !p.effectiveTo || p.effectiveTo >= periodStart;
      return startsBeforeEnd && endsAfterStart;
    })
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));

  return overlapping[0] ?? clientPkgs.find((p) => p.isActive) ?? clientPkgs[0];
}

export function buildGenerationKey(clientId: string, periodStart: string, periodEnd: string): string {
  return `${clientId}:${periodStart}:${periodEnd}`;
}

export function hasDuplicateInvoiceForPeriod(
  invoices: Invoice[],
  clientId: string,
  periodStart: string,
  periodEnd: string,
): Invoice | undefined {
  const key = buildGenerationKey(clientId, periodStart, periodEnd);
  return invoices.find(
    (inv) =>
      inv.status !== 'cancelled' &&
      inv.clientId === clientId &&
      (inv.generationKey === key ||
        (inv.billingPeriodStart === periodStart && inv.billingPeriodEnd === periodEnd)),
  );
}

export interface DraftPreviewLine {
  serviceId?: string;
  videoIds?: string[];
  revisionId?: string;
  description: string;
  quantity: number;
  unitPricePaise: number;
  lineTotalPaise: number;
}

export interface AutoDraftPreview {
  client: Client;
  periodStart: string;
  periodEnd: string;
  packageUsed: ClientPackage | undefined;
  eligibleVideos: Video[];
  skippedCounts: {
    notReviewed: number;
    nonBillable: number;
    onHold: number;
    alreadyInvoiced: number;
  };
  billableRevisions: RevisionRecord[];
  lines: DraftPreviewLine[];
  duplicateInvoice?: Invoice;
  totals: ReturnType<typeof calculateInvoiceTotals>;
}

export function buildAutoDraftPreview(params: {
  state: StudioState;
  clientId: string;
  periodStart: string;
  periodEnd: string;
  includeManagementFee: boolean;
  extraAddons?: { serviceId?: string; description: string; quantity: number; unitPricePaise: number }[];
  discountPaise?: number;
  taxRatePercent?: number;
}): AutoDraftPreview {
  const client = params.state.clients.find((c) => c.id === params.clientId);
  if (!client) throw new Error('Client not found.');

  const pkg = selectPackageForPeriod(
    params.state.clientPackages,
    params.clientId,
    params.periodStart,
    params.periodEnd,
  );
  const editingSrv = params.state.services.find((s) => s.code === 'VIDEO_EDIT');
  const mgmtSrv = params.state.services.find((s) => s.code === 'YT_MGMT');

  const clientVideos = params.state.videos.filter((v) => v.clientId === params.clientId && !v.archivedAt);
  const inPeriod = clientVideos.filter(
    (v) => v.receivedDate >= params.periodStart && v.receivedDate <= params.periodEnd,
  );

  const skippedCounts = {
    notReviewed: 0,
    nonBillable: 0,
    onHold: 0,
    alreadyInvoiced: 0,
  };
  const eligibleVideos: Video[] = [];

  for (const v of inPeriod) {
    if (v.billingStatus === 'invoiced' || v.invoicedInvoiceId) {
      skippedCounts.alreadyInvoiced++;
      continue;
    }
    const elig = resolveBillableEligibility(v);
    if (elig === 'billable') eligibleVideos.push(v);
    else if (elig === 'non_billable') skippedCounts.nonBillable++;
    else if (elig === 'on_hold') skippedCounts.onHold++;
    else skippedCounts.notReviewed++;
  }

  const lines: DraftPreviewLine[] = [];

  // Group billable videos by their snapshotted editing rate (historical pricing preserved!)
  const videosByRate = new Map<number, Video[]>();
  for (const v of eligibleVideos) {
    const rate =
      typeof v.editingRatePaise === 'number' && v.editingRatePaise >= 0
        ? v.editingRatePaise
        : (pkg?.editingRatePaise ?? editingSrv?.defaultPricePaise ?? 30000);
    const list = videosByRate.get(rate) ?? [];
    list.push(v);
    videosByRate.set(rate, list);
  }

  for (const [ratePaise, vids] of videosByRate.entries()) {
    lines.push({
      serviceId: editingSrv?.id,
      videoIds: vids.map((v) => v.id),
      description: `Video Editing (${vids.length} billable ${vids.length === 1 ? 'video' : 'videos'} @ ₹${(ratePaise / 100).toFixed(0)})`,
      quantity: vids.length,
      unitPricePaise: ratePaise,
      lineTotalPaise: calculateLineTotalPaise(vids.length, ratePaise),
    });
  }

  // Monthly YouTube channel management fee (uses client's package rate, never hardcoded)
  const mgmtFeePaise = pkg?.channelManagementFeePaise ?? mgmtSrv?.defaultPricePaise ?? 150000;
  if (params.includeManagementFee && mgmtFeePaise > 0) {
    lines.push({
      serviceId: mgmtSrv?.id,
      description: `YouTube Channel Management (${format(parseISO(params.periodStart), 'dd MMM')} – ${format(parseISO(params.periodEnd), 'dd MMM yyyy')})`,
      quantity: 1,
      unitPricePaise: mgmtFeePaise,
      lineTotalPaise: mgmtFeePaise,
    });
  }

  // Approved extra revisions for this client (never auto-charged unless explicitly approved!)
  const billableRevisions = params.state.revisions.filter(
    (r) =>
      r.clientId === params.clientId &&
      r.isBillableExtra &&
      r.extraChargePaise > 0 &&
      !r.invoicedInvoiceId &&
      r.status === 'resolved',
  );
  for (const rev of billableRevisions) {
    const vid = params.state.videos.find((v) => v.id === rev.videoId);
    lines.push({
      revisionId: rev.id,
      description: `Approved Extra Revision #${rev.revisionNumber}${vid ? ` — ${vid.title}` : ''}`,
      quantity: 1,
      unitPricePaise: rev.extraChargePaise,
      lineTotalPaise: rev.extraChargePaise,
    });
  }

  // Optional approved additional services
  for (const addon of params.extraAddons ?? []) {
    if (!addon.description.trim() || addon.quantity <= 0) continue;
    lines.push({
      serviceId: addon.serviceId,
      description: addon.description.trim(),
      quantity: addon.quantity,
      unitPricePaise: addon.unitPricePaise,
      lineTotalPaise: calculateLineTotalPaise(addon.quantity, addon.unitPricePaise),
    });
  }

  const duplicateInvoice = hasDuplicateInvoiceForPeriod(
    params.state.invoices,
    params.clientId,
    params.periodStart,
    params.periodEnd,
  );

  const totals = calculateInvoiceTotals({
    items: lines,
    discountPaise: params.discountPaise ?? 0,
    taxRatePercent: params.taxRatePercent ?? 0,
    advancePercent: pkg?.advancePaymentPercent ?? 50,
  });

  return {
    client,
    periodStart: params.periodStart,
    periodEnd: params.periodEnd,
    packageUsed: pkg,
    eligibleVideos,
    skippedCounts,
    billableRevisions,
    lines,
    duplicateInvoice,
    totals,
  };
}

export interface InvoicePaymentSummary {
  totalPaidPaise: number;
  advanceReceivedPaise: number;
  netCreditsPaise: number;
  advanceRequiredPaise: number;
  remainingBalancePaise: number;
  overpaymentCreditPaise: number;
}

/**
 * Computes exact advance milestone, verified payments, credits, and balance.
 * Advance is a PAYMENT MILESTONE, never added to the invoice total.
 */
export function computeInvoicePaymentSummary(
  invoice: Invoice,
  payments: Payment[],
  adjustments: InvoiceAdjustment[] = [],
): InvoicePaymentSummary {
  const verified = payments.filter((p) => p.invoiceId === invoice.id && p.status === 'verified');
  const totalPaidPaise = verified.reduce((sum, p) => sum + p.amountPaise, 0);
  const advancePayments = verified
    .filter((p) => p.kind === 'advance')
    .reduce((sum, p) => sum + p.amountPaise, 0);

  const invAdjustments = adjustments.filter((a) => a.invoiceId === invoice.id);
  const netCreditsPaise = invAdjustments.reduce(
    (sum, a) => sum + (a.type === 'credit' ? a.amountPaise : -a.amountPaise),
    0,
  );

  const effectiveTotal = Math.max(0, invoice.grandTotalPaise - netCreditsPaise);
  const advanceRequiredPaise = invoice.advanceRequiredPaise;
  const advanceReceivedPaise = Math.min(
    advanceRequiredPaise,
    advancePayments > 0 ? advancePayments : totalPaidPaise,
  );
  const remainingBalancePaise = Math.max(0, effectiveTotal - totalPaidPaise);
  const overpaymentCreditPaise = Math.max(0, totalPaidPaise - effectiveTotal);

  return {
    totalPaidPaise,
    advanceReceivedPaise,
    netCreditsPaise,
    advanceRequiredPaise,
    remainingBalancePaise,
    overpaymentCreditPaise,
  };
}

export function computeInvoiceDashboardStats(invoices: Invoice[]) {
  const nonCancelled = invoices.filter((i) => i.status !== 'cancelled');
  const totalInvoicedPaise = nonCancelled.reduce((sum, i) => sum + i.grandTotalPaise, 0);
  const totalReceivedPaise = nonCancelled.reduce((sum, i) => sum + i.amountPaidPaise, 0);
  const outstandingPaise = nonCancelled
    .filter((i) => i.status !== 'draft' && i.status !== 'paid')
    .reduce((sum, i) => sum + i.balancePaise, 0);
  const overduePaise = nonCancelled
    .filter((i) => getEffectiveInvoiceStatus(i) === 'overdue')
    .reduce((sum, i) => sum + i.balancePaise, 0);

  return {
    totalInvoicedPaise,
    totalReceivedPaise,
    outstandingPaise,
    overduePaise,
    invoiceCount: invoices.length,
    draftCount: invoices.filter((i) => i.status === 'draft').length,
  };
}
