import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  CreditCard,
  CheckCircle2,
  XCircle,
  Plus,
  Download,
  Clock,
  AlertCircle,
  Receipt,
  MessageCircle,
  Copy,
  Eye,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import { VectorInvoiceRupee } from '../components/brand/StudioIcons';
import { useDataStore } from '../store/dataStore';
import { getEffectiveInvoiceStatus, selectClientMap } from '../store/selectors';
import {
  buildPaymentReminderMessage,
  buildWhatsAppReminderUrl,
  computePaymentDashboardStats,
  filterPayments,
} from '../lib/paymentRules';
import { downloadPaymentReceiptPdf } from '../lib/receiptPdf';
import { RAZORPAY_INTEGRATION_STATUS } from '../services/razorpayStub';
import { formatINR } from '../lib/money';
import { currentMonthKey, formatDateIN, formatRelativeTime } from '../lib/dates';
import {
  INVOICE_STATUS_META,
  PAYMENT_KIND_LABELS,
  PAYMENT_METHOD_LABELS,
  type Payment,
  type PaymentMethod,
  type PaymentStatus,
} from '../types/domain';
import { Badge } from '../components/ui/Badge';
import { DatePicker } from '../components/ui/DatePicker';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { KpiCard } from '../components/dashboard/KpiCard';
import { Modal } from '../components/ui/Modal';
import { FieldWrapper, TextArea } from '../components/ui/FormField';
import { RecordPaymentModal } from '../components/modals/RecordPaymentModal';
import { useToast } from '../components/ui/Toast';

type Tab = 'ledger' | 'reminders' | 'activity';

export function PaymentsPage() {
  const { state, verifyPayment, rejectPayment, recordPaymentReminder } = useDataStore();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<Tab>('ledger');
  const [clientFilter, setClientFilter] = useState('all');
  const [invoiceFilter, setInvoiceFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState<'all' | PaymentMethod>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentStatus>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [recordOpen, setRecordOpen] = useState(false);
  const [detailPayment, setDetailPayment] = useState<Payment | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Payment | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectBusy, setRejectBusy] = useState(false);

  const clientMap = selectClientMap(state);
  const invMap = new Map(state.invoices.map((i) => [i.id, i]));
  const monthKey = currentMonthKey();

  const stats = useMemo(
    () => computePaymentDashboardStats(state.payments, state.invoices, monthKey),
    [state.payments, state.invoices, monthKey],
  );

  const filtered = useMemo(
    () =>
      filterPayments(state.payments, {
        clientId: clientFilter,
        invoiceId: invoiceFilter,
        method: methodFilter,
        status: statusFilter,
        dateFrom,
        dateTo,
      }),
    [state.payments, clientFilter, invoiceFilter, methodFilter, statusFilter, dateFrom, dateTo],
  );

  const unpaidInvoices = useMemo(
    () =>
      state.invoices
        .filter((inv) => {
          const eff = getEffectiveInvoiceStatus(inv);
          return eff !== 'cancelled' && eff !== 'draft' && eff !== 'paid' && inv.balancePaise > 0;
        })
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [state.invoices],
  );

  const paymentActivity = useMemo(
    () =>
      state.activityLogs.filter(
        (l) => l.entityType === 'payment' || l.action.toLowerCase().includes('reminder'),
      ),
    [state.activityLogs],
  );

  const hasFilters =
    clientFilter !== 'all' ||
    invoiceFilter !== 'all' ||
    methodFilter !== 'all' ||
    statusFilter !== 'all' ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const handleRejectSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || !rejectReason.trim()) return;
    setRejectBusy(true);
    try {
      await rejectPayment(rejectTarget.id, rejectReason);
      pushToast('Payment rejected and logged in verification history.');
      setRejectTarget(null);
      setRejectReason('');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to reject payment.', 'error');
    } finally {
      setRejectBusy(false);
    }
  };

  const handleCopyReminder = async (invoiceId: string) => {
    const inv = invMap.get(invoiceId);
    if (!inv) return;
    const cli = clientMap.get(inv.clientId);
    const msg = buildPaymentReminderMessage({
      invoice: inv,
      client: cli,
      businessName: state.settings.businessName,
      paymentInstructions: state.settings.paymentInstructions,
    });
    try {
      await navigator.clipboard.writeText(msg);
      await recordPaymentReminder({
        invoiceId: inv.id,
        clientId: inv.clientId,
        channel: 'copy',
        message: msg,
      });
      pushToast(`Reminder copied & logged for ${inv.invoiceNumber}.`);
    } catch {
      pushToast('Could not access clipboard.', 'error');
    }
  };

  const handleWhatsAppReminder = async (invoiceId: string) => {
    const inv = invMap.get(invoiceId);
    if (!inv) return;
    const cli = clientMap.get(inv.clientId);
    const msg = buildPaymentReminderMessage({
      invoice: inv,
      client: cli,
      businessName: state.settings.businessName,
      paymentInstructions: state.settings.paymentInstructions,
    });
    const url = buildWhatsAppReminderUrl(cli?.phone, msg);
    if (!url) {
      pushToast('Client phone number is missing or invalid for WhatsApp.', 'error');
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
    await recordPaymentReminder({
      invoiceId: inv.id,
      clientId: inv.clientId,
      channel: 'whatsapp',
      message: msg,
    });
    pushToast(`WhatsApp reminder opened & logged for ${cli?.channelName ?? 'client'}.`);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.07em] text-[var(--text-muted)]">
            Payment Settlements
          </p>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
            Verify payments, receipts &amp; client reminders.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setRecordOpen(true)} className="shrink-0">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Record Payment
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3.5">
        <KpiCard
          label="Total Received"
          value={formatINR(stats.totalReceivedPaise, { compact: true })}
          subtext="All verified settlements"
          icon={VectorInvoiceRupee as unknown as LucideIcon}
          tone="success"
        />
        <KpiCard
          label="This Month"
          value={formatINR(stats.receivedThisMonthPaise, { compact: true })}
          subtext="Verified this month"
          icon={Receipt}
        />
        <KpiCard
          label="Total Outstanding"
          value={formatINR(stats.totalOutstandingPaise, { compact: true })}
          subtext={`${stats.pendingInvoicesCount} pending invoices`}
          icon={Clock}
          tone={stats.totalOutstandingPaise > 0 ? 'warning' : 'default'}
        />
        <KpiCard
          label="Total Overdue"
          value={formatINR(stats.totalOverduePaise, { compact: true })}
          subtext="Past due date"
          icon={AlertCircle}
          tone={stats.totalOverduePaise > 0 ? 'danger' : 'default'}
        />
        <KpiCard
          label="Pending Verification"
          value={String(stats.pendingVerificationCount)}
          subtext="Awaiting admin review"
          icon={ShieldCheck}
          tone={stats.pendingVerificationCount > 0 ? 'warning' : 'default'}
        />
      </div>

      {/* Segmented Tabs */}
      <div className="overflow-x-auto no-scrollbar">
        <div
          role="tablist"
          aria-label="Payment workspace views"
          className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-1 min-w-max"
        >
          {(
            [
              { id: 'ledger', label: `Payments Ledger (${state.payments.length})` },
              { id: 'reminders', label: `Unpaid & Reminders (${unpaidInvoices.length})` },
              { id: 'activity', label: 'Recent Activity' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-[7px] px-3.5 py-1.5 text-[12.5px] font-medium whitespace-nowrap transition-all duration-150 ${
                tab === t.id
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'ledger' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="card-surface p-3.5 flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by client"
              value={clientFilter}
              onChange={(e) => setClientFilter(e.target.value)}
              className="h-9 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
            >
              <option value="all">All Clients</option>
              {state.clients.map((c) => (
                <option key={c.id} value={c.id}>{c.channelName}</option>
              ))}
            </select>
            <select
              aria-label="Filter by invoice"
              value={invoiceFilter}
              onChange={(e) => setInvoiceFilter(e.target.value)}
              className="h-9 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
            >
              <option value="all">All Invoices</option>
              {state.invoices.map((i) => (
                <option key={i.id} value={i.id}>{i.invoiceNumber}</option>
              ))}
            </select>
            <select
              aria-label="Filter by method"
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value as 'all' | PaymentMethod)}
              className="h-9 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
            >
              <option value="all">All Methods</option>
              {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                <option key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | PaymentStatus)}
              className="h-9 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending Verification</option>
              <option value="verified">Verified</option>
              <option value="rejected">Rejected</option>
            </select>
            <DatePicker
              aria-label="From date"
              placeholder="From date"
              value={dateFrom}
              onChange={setDateFrom}
              className="w-[156px]"
            />
            <DatePicker
              aria-label="To date"
              placeholder="To date"
              value={dateTo}
              onChange={setDateTo}
              className="w-[156px]"
            />
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setClientFilter('all');
                  setInvoiceFilter('all');
                  setMethodFilter('all');
                  setStatusFilter('all');
                  setDateFrom('');
                  setDateTo('');
                }}
                className="text-[12px] font-medium text-[var(--accent-primary)] hover:underline px-1"
              >
                Clear filters
              </button>
            )}
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={CreditCard}
              title={state.payments.length === 0 ? 'No payments recorded' : 'No matching payments'}
              description="Record manual UPI, bank transfer, cash, or cheque settlements against any open invoice."
              actionLabel="Record Payment"
              onAction={() => setRecordOpen(true)}
            />
          ) : (
            <div className="card-surface overflow-hidden">
              <div className="border-b border-[var(--border-default)] px-5 py-3 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-[var(--text-primary)]">
                  <VectorInvoiceRupee className="h-4 w-4 text-[var(--accent-primary)]" />
                  Recorded Payments
                </span>
                <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
                  {filtered.length} record{filtered.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)]/60 text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    <th className="px-5 py-3">Date</th>
                    <th className="px-3 py-3">Invoice / Client</th>
                    <th className="px-3 py-3 hidden md:table-cell">Method / Kind</th>
                    <th className="px-3 py-3 hidden sm:table-cell">Reference</th>
                    <th className="px-3 py-3 text-right">Amount</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-default)] text-[13px]">
                  {filtered.map((pay) => {
                    const client = clientMap.get(pay.clientId);
                    const inv = invMap.get(pay.invoiceId);
                    return (
                      <tr key={pay.id} className="hover:bg-[var(--bg-hover)]">
                        <td className="px-5 py-3 tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                          {formatDateIN(pay.paymentDate)}
                        </td>
                        <td className="px-3 py-3">
                          {inv ? (
                            <Link to={`/invoices/${inv.id}`} className="font-medium tabular-nums text-[var(--text-primary)] hover:text-[var(--accent-primary)] hover:underline">
                              {inv.invoiceNumber}
                            </Link>
                          ) : (
                            <span className="text-[var(--text-muted)]">—</span>
                          )}
                          <p className="text-[12px] text-[var(--text-muted)]">{client?.channelName ?? 'Unknown'}</p>
                        </td>
                        <td className="px-3 py-3 text-[var(--text-secondary)] hidden md:table-cell">
                          {PAYMENT_METHOD_LABELS[pay.method]} · {PAYMENT_KIND_LABELS[pay.kind]}
                        </td>
                        <td className="px-3 py-3 font-mono text-[12px] text-[var(--text-muted)] hidden sm:table-cell">
                          {pay.transactionRef}
                        </td>
                        <td className="px-3 py-3 text-right font-semibold tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                          {formatINR(pay.amountPaise)}
                        </td>
                        <td className="px-3 py-3">
                          <Badge tone={pay.status === 'verified' ? 'success' : pay.status === 'pending' ? 'warning' : 'danger'}>
                            {pay.status === 'pending' ? 'Pending' : pay.status.charAt(0).toUpperCase() + pay.status.slice(1)}
                          </Badge>
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="View payment details"
                              onClick={() => setDetailPayment(pay)}
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                            {pay.status === 'verified' && (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => {
                                  downloadPaymentReceiptPdf({
                                    payment: pay,
                                    invoice: inv,
                                    client,
                                    settings: state.settings,
                                  });
                                  pushToast('Payment receipt PDF downloaded.');
                                }}
                              >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                Receipt
                              </Button>
                            )}
                            {pay.status === 'pending' && (
                              <>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => {
                                    verifyPayment(pay.id);
                                    pushToast(`Verified ${formatINR(pay.amountPaise)} & updated invoice balance.`);
                                  }}
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  Verify
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setRejectTarget(pay);
                                    setRejectReason('');
                                  }}
                                >
                                  <XCircle className="h-3.5 w-3.5 text-[var(--status-danger-dot)]" aria-hidden="true" />
                                  Reject
                                </Button>
                              </>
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

          {/* Razorpay Future Prep Notice */}
          <div className="card-surface p-4 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[var(--text-muted)]">
            <span>
              <strong className="text-[var(--text-primary)]">Online Payments (Razorpay):</strong>{' '}
              {RAZORPAY_INTEGRATION_STATUS.notes}
            </span>
            <Badge tone="neutral" dot={false}>Prepared for later phase</Badge>
          </div>
        </div>
      )}

      {tab === 'reminders' && (
        unpaidInvoices.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="All issued invoices are settled"
            description="Unpaid and overdue invoices will appear here for manual WhatsApp or copied reminders."
          />
        ) : (
          <div className="card-surface divide-y divide-[var(--border-default)]">
            {unpaidInvoices.map((inv) => {
              const cli = clientMap.get(inv.clientId);
              const eff = getEffectiveInvoiceStatus(inv);
              const lastRem = (state.paymentReminders ?? []).find((r) => r.invoiceId === inv.id);
              const hasValidPhone = Boolean(buildWhatsAppReminderUrl(cli?.phone, 'test'));
              return (
                <div key={inv.id} className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--bg-hover)] transition-colors">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/invoices/${inv.id}`} className="font-semibold text-[13.5px] tabular-nums text-[var(--text-primary)] hover:text-[var(--accent-primary)] hover:underline">
                        {inv.invoiceNumber}
                      </Link>
                      <Badge tone={INVOICE_STATUS_META[eff].tone}>{INVOICE_STATUS_META[eff].label}</Badge>
                      {lastRem && (
                        <span className="text-[11.5px] text-[var(--text-muted)]">
                          Last reminded {formatRelativeTime(lastRem.sentAt)} ({lastRem.channel})
                        </span>
                      )}
                    </div>
                    <p className="text-[12.5px] text-[var(--text-secondary)]">
                      {cli?.channelName ?? 'Client'} · Due {formatDateIN(inv.dueDate)} · Balance{' '}
                      <strong className="tabular-nums text-[var(--text-primary)]">{formatINR(inv.balancePaise)}</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button variant="secondary" size="sm" onClick={() => void handleCopyReminder(inv.id)}>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy Reminder
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={!hasValidPhone}
                      title={hasValidPhone ? 'Open WhatsApp with prefilled reminder' : 'Add a valid client phone number first'}
                      onClick={() => void handleWhatsAppReminder(inv.id)}
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      WhatsApp
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {tab === 'activity' && (
        paymentActivity.length === 0 ? (
          <EmptyState icon={Clock} title="No payment activity yet" description="Payment entries, verifications, rejections, and reminders appear here." />
        ) : (
          <div className="card-surface divide-y divide-[var(--border-default)]">
            {paymentActivity.map((log) => (
              <div key={log.id} className="px-5 py-3 flex items-start justify-between gap-3 text-[13px]">
                <div>
                  <p className="text-[var(--text-primary)]">
                    <span className="font-medium">{log.action}</span>{' '}
                    <span className="text-[var(--text-secondary)]">· {log.entityLabel}</span>
                  </p>
                  <p className="text-[12px] text-[var(--text-muted)]">{log.details}</p>
                </div>
                <span className="text-[11.5px] text-[var(--text-muted)] tabular-nums whitespace-nowrap">
                  {formatRelativeTime(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )
      )}

      <RecordPaymentModal open={recordOpen} onClose={() => setRecordOpen(false)} />

      {/* Payment Detail & Verification History Modal */}
      <Modal
        open={Boolean(detailPayment)}
        onClose={() => setDetailPayment(null)}
        title={detailPayment ? `Payment Details — ${formatINR(detailPayment.amountPaise)}` : 'Payment Details'}
      >
        {detailPayment && (
          <div className="space-y-4 text-[13px]">
            <dl className="space-y-2">
              <div className="flex justify-between"><dt className="text-[var(--text-muted)]">Invoice</dt><dd className="font-medium tabular-nums">{invMap.get(detailPayment.invoiceId)?.invoiceNumber ?? '—'}</dd></div>
              <div className="flex justify-between"><dt className="text-[var(--text-muted)]">Client</dt><dd>{clientMap.get(detailPayment.clientId)?.channelName ?? '—'}</dd></div>
              <div className="flex justify-between"><dt className="text-[var(--text-muted)]">Method / Kind</dt><dd>{PAYMENT_METHOD_LABELS[detailPayment.method]} · {PAYMENT_KIND_LABELS[detailPayment.kind]}</dd></div>
              <div className="flex justify-between"><dt className="text-[var(--text-muted)]">Reference ID</dt><dd className="font-mono text-[12px]">{detailPayment.transactionRef}</dd></div>
              <div className="flex justify-between"><dt className="text-[var(--text-muted)]">Receipt #</dt><dd className="font-mono text-[12px]">{detailPayment.receiptNumber || 'Issued on verification'}</dd></div>
              <div className="flex justify-between"><dt className="text-[var(--text-muted)]">Status</dt><dd><Badge tone={detailPayment.status === 'verified' ? 'success' : detailPayment.status === 'pending' ? 'warning' : 'danger'}>{detailPayment.status}</Badge></dd></div>
            </dl>
            {detailPayment.rejectionReason && (
              <div className="rounded-[8px] bg-[var(--status-danger-bg)] p-3 text-[12.5px] text-[var(--status-danger-text)]">
                <strong>Rejection reason:</strong> {detailPayment.rejectionReason}
              </div>
            )}
            <div className="border-t border-[var(--border-default)] pt-3 space-y-2">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Verification History
              </p>
              {(detailPayment.verificationHistory ?? []).length === 0 ? (
                <p className="text-[12.5px] text-[var(--text-muted)]">No history events recorded.</p>
              ) : (
                <ul className="space-y-2">
                  {(detailPayment.verificationHistory ?? []).map((ev) => (
                    <li key={ev.id} className="rounded-[7px] bg-[var(--bg-subtle)]/50 px-3 py-2 text-[12px]">
                      <div className="flex justify-between font-medium text-[var(--text-primary)]">
                        <span className="capitalize">{ev.action}</span>
                        <span className="text-[var(--text-muted)] tabular-nums">{formatRelativeTime(ev.timestamp)}</span>
                      </div>
                      {ev.reason && <p className="text-[var(--text-secondary)] mt-0.5">{ev.reason}</p>}
                      <p className="text-[11px] text-[var(--text-muted)]">By {ev.performedBy}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Reject Payment Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Payment"
        description="Rejected payments stay preserved for audit history and do NOT reduce the invoice balance."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejectTarget(null)} disabled={rejectBusy}>Cancel</Button>
            <Button variant="danger" type="submit" form="reject-pay-form" loading={rejectBusy}>Reject Payment</Button>
          </>
        }
      >
        <form id="reject-pay-form" onSubmit={handleRejectSubmit} className="space-y-3">
          <FieldWrapper id="rej-reason" label="Reason for Rejection" required>
            <TextArea
              id="rej-reason"
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. UTR not found on bank statement / reversed UPI transfer."
            />
          </FieldWrapper>
        </form>
      </Modal>
    </div>
  );
}
