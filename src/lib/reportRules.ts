import { format, subMonths } from 'date-fns';
import { getEffectiveInvoiceStatus } from '../store/selectors';
import { currentMonthKey, formatMonthShort } from './dates';
import type { Client, Invoice, Payment, StudioState, Video } from '../types/domain';

export interface ReportFilterOptions {
  clientId: string; // 'all' or client.id
  dateFrom: string; // YYYY-MM-DD or ''
  dateTo: string; // YYYY-MM-DD or ''
}

export interface ClientReportRow {
  client: Client;
  videosReceived: number;
  videosPublished: number;
  billedPaise: number;
  collectedPaise: number;
  pendingPaise: number;
}

export interface MonthlyPerformanceRow {
  monthKey: string;
  label: string;
  billedPaise: number;
  collectedPaise: number;
  pendingPaise: number;
  videosCompleted: number;
  activeClients: number;
  // For Recharts
  billedRupees: number;
  collectedRupees: number;
}

export interface ComputedReport {
  revenue: {
    totalVerifiedPaise: number;
    thisMonthPaise: number;
    thisYearPaise: number;
    outstandingPaise: number;
    overduePaise: number;
  };
  clients: {
    total: number;
    active: number;
    inactive: number;
    rows: ClientReportRow[];
  };
  videos: {
    received: number;
    editing: number;
    awaitingApproval: number;
    scheduled: number;
    published: number;
  };
  monthly: MonthlyPerformanceRow[];
  filteredInvoices: Invoice[];
  filteredPayments: Payment[];
  filteredVideos: Video[];
}

function inDateRange(isoDate: string, from: string, to: string): boolean {
  if (from && isoDate < from) return false;
  if (to && isoDate > to) return false;
  return true;
}

export function buildBusinessReport(state: StudioState, filters: ReportFilterOptions): ComputedReport {
  const monthKey = currentMonthKey();
  const yearKey = monthKey.slice(0, 4);

  const matchClient = (cid: string) => filters.clientId === 'all' || cid === filters.clientId;

  const filteredClients = state.clients.filter((c) => matchClient(c.id));
  const filteredVideos = state.videos.filter(
    (v) => !v.archivedAt && matchClient(v.clientId) && inDateRange(v.receivedDate, filters.dateFrom, filters.dateTo),
  );
  const filteredInvoices = state.invoices.filter(
    (i) => matchClient(i.clientId) && inDateRange(i.issueDate, filters.dateFrom, filters.dateTo),
  );
  const filteredPayments = state.payments.filter(
    (p) => matchClient(p.clientId) && inDateRange(p.paymentDate, filters.dateFrom, filters.dateTo),
  );

  const verifiedPayments = filteredPayments.filter((p) => p.status === 'verified');
  const totalVerifiedPaise = verifiedPayments.reduce((sum, p) => sum + p.amountPaise, 0);

  // Month/Year revenue respecting client filter
  const allClientVerified = state.payments.filter((p) => p.status === 'verified' && matchClient(p.clientId));
  const thisMonthPaise = allClientVerified
    .filter((p) => p.paymentDate.startsWith(monthKey))
    .reduce((sum, p) => sum + p.amountPaise, 0);
  const thisYearPaise = allClientVerified
    .filter((p) => p.paymentDate.startsWith(yearKey))
    .reduce((sum, p) => sum + p.amountPaise, 0);

  const openInvoices = filteredInvoices.filter((inv) => {
    const eff = getEffectiveInvoiceStatus(inv);
    return eff !== 'cancelled' && eff !== 'draft' && eff !== 'paid' && inv.balancePaise > 0;
  });
  const outstandingPaise = openInvoices.reduce((sum, i) => sum + i.balancePaise, 0);
  const overduePaise = openInvoices
    .filter((i) => getEffectiveInvoiceStatus(i) === 'overdue')
    .reduce((sum, i) => sum + i.balancePaise, 0);

  const clientRows: ClientReportRow[] = filteredClients
    .map((client) => {
      const cVideos = filteredVideos.filter((v) => v.clientId === client.id);
      const cInvs = filteredInvoices.filter((i) => i.clientId === client.id && i.status !== 'cancelled' && i.status !== 'draft');
      const cPays = verifiedPayments.filter((p) => p.clientId === client.id);
      const billedPaise = cInvs.reduce((sum, i) => sum + i.grandTotalPaise, 0);
      const collectedPaise = cPays.reduce((sum, p) => sum + p.amountPaise, 0);
      const pendingPaise = cInvs
        .filter((i) => getEffectiveInvoiceStatus(i) !== 'paid')
        .reduce((sum, i) => sum + i.balancePaise, 0);
      return {
        client,
        videosReceived: cVideos.length,
        videosPublished: cVideos.filter((v) => v.status === 'published').length,
        billedPaise,
        collectedPaise,
        pendingPaise,
      };
    })
    .sort((a, b) => b.collectedPaise - a.collectedPaise);

  const monthly: MonthlyPerformanceRow[] = [];
  for (let i = 5; i >= 0; i--) {
    const key = format(subMonths(new Date(), i), 'yyyy-MM');
    const mInvs = filteredInvoices.filter(
      (inv) => inv.status !== 'cancelled' && inv.status !== 'draft' && inv.issueDate.startsWith(key),
    );
    const billedPaise = mInvs.reduce((sum, inv) => sum + inv.grandTotalPaise, 0);
    const collectedPaise = verifiedPayments
      .filter((p) => p.paymentDate.startsWith(key))
      .reduce((sum, p) => sum + p.amountPaise, 0);
    const pendingPaise = mInvs
      .filter((inv) => getEffectiveInvoiceStatus(inv) !== 'paid')
      .reduce((sum, inv) => sum + inv.balancePaise, 0);
    const videosCompleted = filteredVideos.filter(
      (v) =>
        (v.status === 'approved' || v.status === 'scheduled' || v.status === 'published') &&
        (v.publishedDate || v.receivedDate).startsWith(key),
    ).length;
    const activeClients = filteredClients.filter((c) => c.accountStatus === 'active').length;

    monthly.push({
      monthKey: key,
      label: formatMonthShort(key),
      billedPaise,
      collectedPaise,
      pendingPaise,
      videosCompleted,
      activeClients,
      billedRupees: Math.round(billedPaise / 100),
      collectedRupees: Math.round(collectedPaise / 100),
    });
  }

  return {
    revenue: {
      totalVerifiedPaise,
      thisMonthPaise,
      thisYearPaise,
      outstandingPaise,
      overduePaise,
    },
    clients: {
      total: filteredClients.length,
      active: filteredClients.filter((c) => c.accountStatus === 'active').length,
      inactive: filteredClients.filter((c) => c.accountStatus !== 'active').length,
      rows: clientRows,
    },
    videos: {
      received: filteredVideos.length,
      editing: filteredVideos.filter((v) => v.status === 'editing' || v.status === 'revision_requested').length,
      awaitingApproval: filteredVideos.filter((v) => v.status === 'awaiting_approval').length,
      scheduled: filteredVideos.filter((v) => v.status === 'scheduled').length,
      published: filteredVideos.filter((v) => v.status === 'published').length,
    },
    monthly,
    filteredInvoices,
    filteredPayments,
    filteredVideos,
  };
}
