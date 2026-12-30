import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, FileText, ArrowRight } from 'lucide-react';
import { VectorInvoiceRupee } from '../../components/brand/StudioIcons';
import { useClientPortal } from '../../store/clientPortalStore';
import { getEffectiveInvoiceStatus } from '../../store/selectors';
import { computeInvoicePaymentSummary } from '../../lib/billingRules';
import { downloadInvoicePdf } from '../../lib/invoicePdf';
import { formatINR } from '../../lib/money';
import { formatDateIN, formatShortDateIN } from '../../lib/dates';
import { INVOICE_STATUS_META, PAYMENT_METHOD_LABELS, type Invoice, type StudioSettings } from '../../types/domain';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { TableSkeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../components/ui/Toast';

export function PortalInvoicesPage() {
  const { client, invoices, invoiceItems, invoiceAdjustments, payments, settings, loading, error } = useClientPortal();
  const { pushToast } = useToast();
  const [selected, setSelected] = useState<Invoice | null>(null);

  if (loading) {
    return <TableSkeleton rows={5} />;
  }
  if (error) {
    return (
      <div role="alert" className="rounded-[12px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] p-4 text-[13px] text-[var(--status-danger-text)]">
        {error}
      </div>
    );
  }

  // Defense-in-depth filter: never show draft invoices even if returned
  const visibleInvoices = invoices.filter((i) => i.status !== 'draft');

  const handleDownload = (inv: Invoice) => {
    const items = invoiceItems.filter((it) => it.invoiceId === inv.id);
    const invPayments = payments.filter((p) => p.invoiceId === inv.id);
    const invAdjustments = invoiceAdjustments.filter((a) => a.invoiceId === inv.id);
    downloadInvoicePdf({
      invoice: inv,
      items,
      client: client ?? undefined,
      settings: settings as StudioSettings,
      payments: invPayments,
      adjustments: invAdjustments,
    });
    pushToast(`Downloaded ${inv.invoiceNumber}.pdf`);
  };

  if (visibleInvoices.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="No invoices issued yet"
        description="Issued invoices will appear here once finalized by our studio."
      />
    );
  }

  const totalBilledPaise = visibleInvoices
    .filter((i) => getEffectiveInvoiceStatus(i) !== 'cancelled')
    .reduce((s, i) => s + i.grandTotalPaise, 0);
  const totalPaidPaise = visibleInvoices.reduce((s, i) => s + i.amountPaidPaise, 0);
  const totalDuePaise = visibleInvoices
    .filter((i) => getEffectiveInvoiceStatus(i) !== 'cancelled')
    .reduce((s, i) => s + i.balancePaise, 0);

  const selectedItems = selected ? invoiceItems.filter((it) => it.invoiceId === selected.id) : [];
  const selectedPayments = selected ? payments.filter((p) => p.invoiceId === selected.id) : [];
  const selectedAdjustments = selected ? invoiceAdjustments.filter((a) => a.invoiceId === selected.id) : [];
  const selectedSummary = selected ? computeInvoicePaymentSummary(selected, selectedPayments, selectedAdjustments) : null;

  return (
    <div className="space-y-4">
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <p className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[var(--text-secondary)]">
          <VectorInvoiceRupee className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
          <span>
            <span className="font-semibold tabular-nums text-[var(--text-primary)]">{visibleInvoices.length}</span>{' '}
            {visibleInvoices.length === 1 ? 'invoice' : 'invoices'} · INR
          </span>
        </p>
        <Link
          to="/portal/payments"
          className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--accent-primary)] hover:underline"
        >
          Payment History
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Unified 3-Column Summary Strip */}
      <section aria-label="Billing totals" className="card-warm overflow-hidden">
        <div className="grid grid-cols-3 divide-x divide-[var(--border-default)]">
          <div className="p-3.5 sm:p-4">
            <p className="text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Invoiced
            </p>
            <p className="mt-1 text-[15px] sm:text-[20px] font-semibold tabular-nums text-[var(--text-primary)] truncate">
              {formatINR(totalBilledPaise, { compact: true })}
            </p>
          </div>
          <div className="p-3.5 sm:p-4">
            <p className="text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Verified Paid
            </p>
            <p className="mt-1 text-[15px] sm:text-[20px] font-semibold tabular-nums text-[var(--status-success-text)] truncate">
              {formatINR(totalPaidPaise, { compact: true })}
            </p>
          </div>
          <div className="p-3.5 sm:p-4">
            <p className="text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Outstanding
            </p>
            <p className="mt-1 text-[15px] sm:text-[20px] font-semibold tabular-nums text-[var(--text-primary)] truncate">
              {formatINR(totalDuePaise, { compact: true })}
            </p>
          </div>
        </div>
      </section>

      {/* Mobile Invoice Cards */}
      <div className="space-y-3 md:hidden">
        {visibleInvoices.map((inv) => {
          const eff = getEffectiveInvoiceStatus(inv);
          const meta = INVOICE_STATUS_META[eff];
          return (
            <article key={inv.id} className="card-surface card-interactive p-4 space-y-3">
              <button
                type="button"
                onClick={() => setSelected(inv)}
                className="w-full text-left space-y-3 focus-visible:outline-none"
                aria-label={`View invoice ${inv.invoiceNumber}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                      <VectorInvoiceRupee className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">Invoice</p>
                      <p className="text-[15.5px] font-semibold tabular-nums text-[var(--text-primary)] truncate">
                        {inv.invoiceNumber}
                      </p>
                    </div>
                  </div>
                  <Badge tone={meta.tone}>{meta.label}</Badge>
                </div>

                <div className="flex items-end justify-between gap-3">
                  <div className="text-[12px] text-[var(--text-muted)] tabular-nums">
                    <p>{formatShortDateIN(inv.billingPeriodStart)} – {formatShortDateIN(inv.billingPeriodEnd)}</p>
                    <p>Due {formatDateIN(inv.dueDate)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">Balance</p>
                    <p className="text-[17px] font-semibold tabular-nums text-[var(--text-primary)]">
                      {formatINR(inv.balancePaise, { compact: true })}
                    </p>
                  </div>
                </div>
              </button>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border-default)]">
                <Button variant="secondary" size="sm" className="h-9 justify-center" onClick={() => setSelected(inv)}>
                  View Details
                </Button>
                <Button variant="secondary" size="sm" className="h-9 justify-center" onClick={() => handleDownload(inv)}>
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  PDF
                </Button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Desktop Invoices Table */}
      <div className="hidden md:block card-surface overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-default)] bg-[var(--bg-warm-tint)]/75 text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              <th className="px-5 py-3">Invoice #</th>
              <th className="px-3 py-3">Billing Period</th>
              <th className="px-3 py-3">Issued</th>
              <th className="px-3 py-3">Due</th>
              <th className="px-3 py-3 text-right">Total</th>
              <th className="px-3 py-3 text-right">Paid</th>
              <th className="px-3 py-3 text-right">Balance</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-default)] text-[13px]">
            {visibleInvoices.map((inv) => {
              const eff = getEffectiveInvoiceStatus(inv);
              const meta = INVOICE_STATUS_META[eff];
              return (
                <tr key={inv.id} className="hover:bg-[var(--bg-hover)]/65 transition-colors">
                  <td className="px-5 py-3 font-semibold tabular-nums text-[var(--text-primary)]">{inv.invoiceNumber}</td>
                  <td className="px-3 py-3 tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                    {formatShortDateIN(inv.billingPeriodStart)} – {formatShortDateIN(inv.billingPeriodEnd)}
                  </td>
                  <td className="px-3 py-3 tabular-nums text-[var(--text-muted)] whitespace-nowrap">{formatDateIN(inv.issueDate)}</td>
                  <td className="px-3 py-3 tabular-nums text-[var(--text-muted)] whitespace-nowrap">{formatDateIN(inv.dueDate)}</td>
                  <td className="px-3 py-3 text-right tabular-nums font-medium text-[var(--text-primary)]">{formatINR(inv.grandTotalPaise)}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-[var(--status-success-text)]">{formatINR(inv.amountPaidPaise)}</td>
                  <td className="px-3 py-3 text-right tabular-nums font-semibold text-[var(--text-primary)]">{formatINR(inv.balancePaise)}</td>
                  <td className="px-3 py-3"><Badge tone={meta.tone}>{meta.label}</Badge></td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <Button variant="secondary" size="sm" onClick={() => setSelected(inv)}>
                        View
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => handleDownload(inv)}>
                        <Download className="h-3.5 w-3.5" aria-hidden="true" /> PDF
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Invoice Detail Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        size="lg"
        title={selected ? `Invoice ${selected.invoiceNumber}` : 'Invoice Details'}
        description={
          selected
            ? `${formatDateIN(selected.billingPeriodStart)} – ${formatDateIN(selected.billingPeriodEnd)}`
            : undefined
        }
        footer={
          selected ? (
            <>
              <Button variant="secondary" onClick={() => setSelected(null)}>Close</Button>
              <Button variant="primary" onClick={() => handleDownload(selected)}>
                <Download className="h-3.5 w-3.5" aria-hidden="true" /> Download PDF
              </Button>
            </>
          ) : undefined
        }
      >
        {selected && selectedSummary && (
          <div className="space-y-5 text-[13px]">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-warm-tint)]/60 p-3">
              <p className="text-[12px] text-[var(--text-muted)] tabular-nums">
                Issued {formatDateIN(selected.issueDate)} · Due {formatDateIN(selected.dueDate)}
              </p>
              <Badge tone={INVOICE_STATUS_META[getEffectiveInvoiceStatus(selected)].tone}>
                {INVOICE_STATUS_META[getEffectiveInvoiceStatus(selected)].label}
              </Badge>
            </div>

            <div className="overflow-x-auto rounded-[10px] border border-[var(--border-default)]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)]/50 text-[11.5px] font-semibold uppercase text-[var(--text-muted)]">
                    <th className="px-3.5 py-2">Description</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Rate</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-default)]">
                  {selectedItems.map((it) => (
                    <tr key={it.id}>
                      <td className="px-3.5 py-2.5 text-[var(--text-primary)]">{it.description}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-[var(--text-secondary)]">{it.quantity}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-[var(--text-secondary)]">{formatINR(it.unitPricePaise)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums font-medium text-[var(--text-primary)]">{formatINR(it.lineTotalPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="ml-auto max-w-xs space-y-1.5 text-[13px]">
              <div className="flex justify-between"><span className="text-[var(--text-muted)]">Subtotal</span><span className="tabular-nums">{formatINR(selected.subtotalPaise)}</span></div>
              {selected.discountPaise > 0 && (
                <div className="flex justify-between"><span className="text-[var(--text-muted)]">Discount</span><span className="tabular-nums">- {formatINR(selected.discountPaise)}</span></div>
              )}
              {selected.taxRatePercent > 0 && (
                <div className="flex justify-between"><span className="text-[var(--text-muted)]">Tax ({selected.taxRatePercent}%)</span><span className="tabular-nums">{formatINR(selected.taxPaise)}</span></div>
              )}
              <div className="flex justify-between border-t border-[var(--border-default)] pt-1.5 font-semibold text-[var(--text-primary)]">
                <span>Total Charges</span><span className="tabular-nums">{formatINR(selected.grandTotalPaise)}</span>
              </div>
              {selectedSummary.netCreditsPaise !== 0 && (
                <div className="flex justify-between text-[var(--text-secondary)]">
                  <span>{selectedSummary.netCreditsPaise > 0 ? 'Credit Adjustments' : 'Debit Adjustments'}</span>
                  <span className="tabular-nums">
                    {selectedSummary.netCreditsPaise > 0 ? '- ' : '+ '}
                    {formatINR(Math.abs(selectedSummary.netCreditsPaise))}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[var(--status-success-text)]">
                <span>Verified Payments</span><span className="tabular-nums">- {formatINR(selectedSummary.totalPaidPaise)}</span>
              </div>
              <div className="flex justify-between border-t border-[var(--border-default)] pt-1.5 font-semibold text-[var(--text-primary)]">
                <span>Remaining Balance</span><span className="tabular-nums">{formatINR(selectedSummary.remainingBalancePaise)}</span>
              </div>
            </div>

            {(selected.snapshot?.paymentInstructions || settings.paymentInstructions) && (
              <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-warm-tint)]/55 p-3.5">
                <p className="text-[12px] font-semibold text-[var(--text-primary)] mb-1">Payment Details</p>
                <p className="text-[12.5px] text-[var(--text-secondary)] whitespace-pre-wrap">
                  {selected.snapshot?.paymentInstructions || settings.paymentInstructions}
                </p>
              </div>
            )}

            {selectedPayments.length > 0 && (
              <div>
                <p className="text-[12px] font-semibold text-[var(--text-primary)] mb-2">Payments</p>
                <div className="divide-y divide-[var(--border-default)] rounded-[10px] border border-[var(--border-default)]">
                  {selectedPayments.map((p) => (
                    <div key={p.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-[12.5px]">
                      <div>
                        <p className="font-medium text-[var(--text-primary)]">{formatDateIN(p.paymentDate)} · {PAYMENT_METHOD_LABELS[p.method]}</p>
                        <p className="text-[11.5px] font-mono text-[var(--text-muted)]">{p.transactionRef}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums font-semibold">{formatINR(p.amountPaise)}</span>
                        <Badge tone={p.status === 'verified' ? 'success' : p.status === 'pending' ? 'warning' : 'danger'}>
                          {p.status === 'pending' ? 'Pending' : p.status === 'verified' ? 'Verified' : 'Rejected'}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
