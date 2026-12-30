import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  FilePlus2,
  FileText,
  Check,
  Send,
  CreditCard,
  Calculator,
  Download,
  IndianRupee,
  Clock,
  AlertCircle,
  Receipt,
} from 'lucide-react';
import { useDataStore } from '../store/dataStore';
import { getEffectiveInvoiceStatus, selectClientMap } from '../store/selectors';
import { computeInvoiceDashboardStats } from '../lib/billingRules';
import { downloadInvoicePdf } from '../lib/invoicePdf';
import { formatINR } from '../lib/money';
import { formatDateIN, formatShortDateIN } from '../lib/dates';
import { Badge } from '../components/ui/Badge';
import { DatePicker, MonthPicker } from '../components/ui/DatePicker';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { KpiCard } from '../components/dashboard/KpiCard';
import { CreateInvoiceModal } from '../components/modals/CreateInvoiceModal';
import { AutoGenerateInvoiceModal } from '../components/modals/AutoGenerateInvoiceModal';
import { RecordPaymentModal } from '../components/modals/RecordPaymentModal';
import { useToast } from '../components/ui/Toast';
import { INVOICE_STATUS_META, type InvoiceStatus } from '../types/domain';

export function InvoicesPage() {
  const { state, updateInvoiceStatus } = useDataStore();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [clientFilter, setClientFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [periodFilter, setPeriodFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');

  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    if (searchParams.get('create') === '1') {
      setCreateOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('create');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);
  const [autoOpen, setAutoOpen] = useState(false);
  const [payInvoiceId, setPayInvoiceId] = useState<string | undefined>(undefined);
  const [payOpen, setPayOpen] = useState(false);

  const clientMap = selectClientMap(state);
  const stats = useMemo(() => computeInvoiceDashboardStats(state.invoices), [state.invoices]);

  const filtered = useMemo(() => {
    return [...state.invoices]
      .filter((inv) => {
        if (clientFilter !== 'all' && inv.clientId !== clientFilter) return false;
        const eff = getEffectiveInvoiceStatus(inv);
        if (statusFilter !== 'all' && eff !== statusFilter) return false;
        if (periodFilter && !inv.billingPeriodStart.startsWith(periodFilter) && !inv.billingPeriodEnd.startsWith(periodFilter)) {
          return false;
        }
        if (dateFrom && inv.issueDate < dateFrom) return false;
        return true;
      })
      .sort((a, b) => b.issueDate.localeCompare(a.issueDate) || b.invoiceNumber.localeCompare(a.invoiceNumber));
  }, [state.invoices, clientFilter, statusFilter, periodFilter, dateFrom]);

  const hasFilters = clientFilter !== 'all' || statusFilter !== 'all' || Boolean(periodFilter) || Boolean(dateFrom);

  return (
    <div className="space-y-5">
      {/* Header + Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.07em] text-[var(--text-muted)]">
            Billing Ledger
          </p>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
            Draft, sent &amp; paid INR invoices.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="secondary" size="sm" onClick={() => setAutoOpen(true)}>
            <Calculator className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Generate Monthly Draft
          </Button>
          <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            Create Invoice
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Total Invoiced"
          value={formatINR(stats.totalInvoicedPaise, { compact: true })}
          subtext={`${stats.invoiceCount} total invoices (${stats.draftCount} draft)`}
          icon={Receipt}
        />
        <KpiCard
          label="Total Received"
          value={formatINR(stats.totalReceivedPaise, { compact: true })}
          subtext="Verified payments only"
          icon={IndianRupee}
          tone="success"
        />
        <KpiCard
          label="Outstanding Amount"
          value={formatINR(stats.outstandingPaise, { compact: true })}
          subtext="Issued unpaid balances"
          icon={Clock}
          tone={stats.outstandingPaise > 0 ? 'warning' : 'default'}
        />
        <KpiCard
          label="Overdue Amount"
          value={formatINR(stats.overduePaise, { compact: true })}
          subtext="Past due date"
          icon={AlertCircle}
          tone={stats.overduePaise > 0 ? 'danger' : 'default'}
        />
      </div>

      {/* Filter Bar */}
      <div className="card-surface p-3.5 flex flex-wrap items-center gap-2.5">
        <select
          aria-label="Filter by client"
          value={clientFilter}
          onChange={(e) => setClientFilter(e.target.value)}
          className="h-9 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
        >
          <option value="all">All Clients</option>
          {state.clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.channelName}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | InvoiceStatus)}
          className="h-9 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
        >
          <option value="all">All Statuses</option>
          {(Object.keys(INVOICE_STATUS_META) as InvoiceStatus[]).map((st) => (
            <option key={st} value={st}>
              {INVOICE_STATUS_META[st].label}
            </option>
          ))}
        </select>

        <MonthPicker
          aria-label="Filter by billing period month"
          placeholder="Billing month"
          value={periodFilter}
          onChange={setPeriodFilter}
          className="w-[156px]"
        />

        <DatePicker
          aria-label="Issued on or after"
          placeholder="Issued after"
          value={dateFrom}
          onChange={setDateFrom}
          className="w-[156px]"
        />

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setClientFilter('all');
              setStatusFilter('all');
              setPeriodFilter('');
              setDateFrom('');
            }}
            className="text-[12px] font-medium text-[var(--accent-primary)] hover:underline px-1.5"
          >
            Clear filters
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={state.invoices.length === 0 ? 'No invoices created yet' : 'No invoices match filters'}
          description="Generate a monthly draft from billable videos or create a manual invoice."
          actionLabel="Generate Monthly Draft"
          onAction={() => setAutoOpen(true)}
        />
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-warm-tint)]/65 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                  <th className="px-5 py-3">Invoice #</th>
                  <th className="px-3 py-3">Client</th>
                  <th className="px-3 py-3 hidden lg:table-cell">Period</th>
                  <th className="px-3 py-3 hidden md:table-cell">Due Date</th>
                  <th className="px-3 py-3 text-right">Total</th>
                  <th className="px-3 py-3 text-right hidden sm:table-cell">Balance</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)] text-[13px]">
                {filtered.map((inv) => {
                  const eff = getEffectiveInvoiceStatus(inv);
                  const meta = INVOICE_STATUS_META[eff];
                  const client = clientMap.get(inv.clientId);
                  return (
                    <tr
                      key={inv.id}
                      onClick={() => navigate(`/invoices/${inv.id}`)}
                      className="hover:bg-[var(--bg-warm-tint)]/45 cursor-pointer transition-colors"
                    >
                      <td className="px-5 py-3 font-medium text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-3 py-3 text-[var(--text-secondary)]">
                        {client?.channelName ?? 'Unknown'}
                      </td>
                      <td className="px-3 py-3 text-[var(--text-muted)] tabular-nums hidden lg:table-cell whitespace-nowrap">
                        {formatShortDateIN(inv.billingPeriodStart)} – {formatShortDateIN(inv.billingPeriodEnd)}
                      </td>
                      <td className="px-3 py-3 text-[var(--text-muted)] tabular-nums hidden md:table-cell whitespace-nowrap">
                        {formatDateIN(inv.dueDate)}
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                        {formatINR(inv.grandTotalPaise)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-[var(--text-secondary)] hidden sm:table-cell whitespace-nowrap">
                        {formatINR(inv.balancePaise)}
                      </td>
                      <td className="px-3 py-3">
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </td>
                      <td
                        className="px-5 py-3 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Download ${inv.invoiceNumber} PDF`}
                            title="Download PDF"
                            onClick={() => {
                              downloadInvoicePdf({
                                invoice: inv,
                                items: state.invoiceItems.filter((it) => it.invoiceId === inv.id),
                                client,
                                settings: state.settings,
                                payments: state.payments,
                                adjustments: (state.invoiceAdjustments ?? []).filter((a) => a.invoiceId === inv.id),
                              });
                              pushToast(`Downloaded ${inv.invoiceNumber}.pdf`);
                            }}
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          {inv.status === 'draft' && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                updateInvoiceStatus(inv.id, 'approved');
                                pushToast(`${inv.invoiceNumber} approved & snapshot frozen.`);
                              }}
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" /> Approve
                            </Button>
                          )}
                          {inv.status === 'approved' && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                updateInvoiceStatus(inv.id, 'sent');
                                pushToast(`${inv.invoiceNumber} marked as Sent.`);
                              }}
                            >
                              <Send className="h-3.5 w-3.5" aria-hidden="true" /> Send
                            </Button>
                          )}
                          {eff !== 'paid' && eff !== 'cancelled' && eff !== 'draft' && inv.balancePaise > 0 && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setPayInvoiceId(inv.id);
                                setPayOpen(true);
                              }}
                            >
                              <CreditCard className="h-3.5 w-3.5" aria-hidden="true" /> Pay
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <AutoGenerateInvoiceModal
        open={autoOpen}
        onClose={() => setAutoOpen(false)}
        onCreated={(id) => navigate(`/invoices/${id}`)}
      />
      <CreateInvoiceModal open={createOpen} onClose={() => setCreateOpen(false)} />
      <RecordPaymentModal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        defaultInvoiceId={payInvoiceId}
      />
    </div>
  );
}
