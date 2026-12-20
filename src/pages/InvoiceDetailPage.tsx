import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  Printer,
  Check,
  Send,
  CreditCard,
  XCircle,
  Play,
  Plus,
  FileText,
  Lock,
} from 'lucide-react';
import { useDataStore } from '../store/dataStore';
import { getEffectiveInvoiceStatus } from '../store/selectors';
import { computeInvoicePaymentSummary } from '../lib/billingRules';
import { downloadInvoicePdf } from '../lib/invoicePdf';
import { downloadPaymentReceiptPdf } from '../lib/receiptPdf';
import { formatINR, rupeesToPaise } from '../lib/money';
import { formatDateIN } from '../lib/dates';
import {
  INVOICE_STATUS_META,
  PAYMENT_KIND_LABELS,
  PAYMENT_METHOD_LABELS,
} from '../types/domain';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { FieldWrapper, SelectInput, TextArea, TextInput } from '../components/ui/FormField';
import { RecordPaymentModal } from '../components/modals/RecordPaymentModal';
import { useToast } from '../components/ui/Toast';

export function InvoiceDetailPage() {
  const { invoiceId } = useParams<{ invoiceId: string }>();
  const { state, updateInvoiceStatus, cancelInvoice, addInvoiceAdjustment, verifyPayment } =
    useDataStore();
  const { pushToast } = useToast();

  const [payOpen, setPayOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelBusy, setCancelBusy] = useState(false);

  const [adjOpen, setAdjOpen] = useState(false);
  const [adjType, setAdjType] = useState<'credit' | 'debit'>('credit');
  const [adjAmount, setAdjAmount] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [adjBusy, setAdjBusy] = useState(false);

  const invoice = state.invoices.find((i) => i.id === invoiceId);
  if (!invoice) {
    return (
      <div className="space-y-4">
        <Link to="/invoices" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--accent-primary)] hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Invoices
        </Link>
        <EmptyState icon={FileText} title="Invoice not found" description="This invoice record could not be found." />
      </div>
    );
  }

  const client = state.clients.find((c) => c.id === invoice.clientId);
  const items = state.invoiceItems.filter((it) => it.invoiceId === invoice.id);
  const payments = state.payments
    .filter((p) => p.invoiceId === invoice.id)
    .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  const adjustments = (state.invoiceAdjustments ?? []).filter((a) => a.invoiceId === invoice.id);

  const eff = getEffectiveInvoiceStatus(invoice);
  const meta = INVOICE_STATUS_META[eff];
  const summary = computeInvoicePaymentSummary(invoice, state.payments, adjustments);
  const snap = invoice.snapshot;

  const bizName = snap?.businessName || state.settings.businessName || 'Studio Admin';
  const bizEmail = snap?.email || state.settings.email;
  const bizPhone = snap?.phone || state.settings.phone;
  const bizAddress = snap?.address || state.settings.address;
  const payInst = snap?.paymentInstructions || state.settings.paymentInstructions;

  const cliChannel = snap?.channelName || client?.channelName || 'Client';
  const cliName = snap?.clientName || client?.name || '';
  const cliEmail = snap?.clientEmail || client?.email || '';
  const cliPhone = snap?.clientPhone || client?.phone || '';

  const handleDownloadPdf = () => {
    downloadInvoicePdf({
      invoice,
      items,
      client,
      settings: state.settings,
      payments: state.payments,
      adjustments,
    });
    pushToast(`Downloaded ${invoice.invoiceNumber}.pdf`);
  };

  const handleCancel = async (e: FormEvent) => {
    e.preventDefault();
    if (!cancelReason.trim()) return;
    setCancelBusy(true);
    try {
      await cancelInvoice(invoice.id, cancelReason);
      pushToast(`Cancelled ${invoice.invoiceNumber}. Linked videos unlocked for future billing.`);
      setCancelOpen(false);
      setCancelReason('');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to cancel invoice.', 'error');
    } finally {
      setCancelBusy(false);
    }
  };

  const handleAdjustment = async (e: FormEvent) => {
    e.preventDefault();
    let amountPaise = 0;
    try {
      amountPaise = rupeesToPaise(adjAmount);
    } catch {
      pushToast('Enter a valid INR amount.', 'error');
      return;
    }
    setAdjBusy(true);
    try {
      await addInvoiceAdjustment({
        invoiceId: invoice.id,
        type: adjType,
        amountPaise,
        reason: adjReason,
      });
      pushToast(`${adjType === 'credit' ? 'Credit note' : 'Debit adjustment'} applied.`);
      setAdjOpen(false);
      setAdjAmount('');
      setAdjReason('');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to add adjustment.', 'error');
    } finally {
      setAdjBusy(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Top Action Bar (hidden when printing) */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-3">
        <Link to="/invoices" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--accent-primary)] hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Invoices
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" aria-hidden="true" /> Print
          </Button>
          <Button variant="primary" size="sm" onClick={handleDownloadPdf}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" /> Download PDF
          </Button>
          {invoice.status === 'draft' && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                updateInvoiceStatus(invoice.id, 'approved');
                pushToast(`${invoice.invoiceNumber} approved & pricing snapshot frozen.`);
              }}
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" /> Approve Draft
            </Button>
          )}
          {invoice.status === 'approved' && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                updateInvoiceStatus(invoice.id, 'sent');
                pushToast(`${invoice.invoiceNumber} marked as Sent.`);
              }}
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" /> Mark Sent
            </Button>
          )}
          {eff !== 'paid' && eff !== 'cancelled' && eff !== 'draft' && summary.remainingBalancePaise > 0 && (
            <Button variant="secondary" size="sm" onClick={() => setPayOpen(true)}>
              <CreditCard className="h-3.5 w-3.5" aria-hidden="true" /> Record Payment
            </Button>
          )}
          {invoice.status !== 'cancelled' && (
            <>
              <Button variant="ghost" size="sm" onClick={() => setAdjOpen(true)}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Credit / Debit
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setCancelOpen(true)}>
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" /> Cancel
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Printable Invoice Preview Card */}
      <article className="card-surface p-6 sm:p-8 space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[var(--border-default)] pb-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[9px] bg-[#2563eb] text-white">
              <Play className="h-5 w-5 fill-current" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-[19px] font-semibold text-[var(--text-primary)]">{bizName}</h2>
              {bizAddress && <p className="text-[12.5px] text-[var(--text-muted)] max-w-sm">{bizAddress}</p>}
              {(bizEmail || bizPhone) && (
                <p className="text-[12.5px] text-[var(--text-muted)]">
                  {[bizEmail, bizPhone].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
          </div>

          <div className="sm:text-right space-y-1">
            <p className="text-[20px] font-bold tracking-tight text-[var(--text-primary)]">INVOICE</p>
            <p className="font-mono text-[13.5px] font-semibold text-[var(--accent-primary)]">{invoice.invoiceNumber}</p>
            <div className="flex sm:justify-end items-center gap-2">
              <Badge tone={meta.tone}>{meta.label}</Badge>
              {snap && (
                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]" title="Issued snapshot frozen">
                  <Lock className="h-3 w-3" aria-hidden="true" /> Snapshot locked
                </span>
              )}
            </div>
          </div>
        </header>

        {/* Bill To + Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
          <div className="space-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">Bill To</p>
            <p className="font-semibold text-[var(--text-primary)] text-[14.5px]">{cliChannel}</p>
            {cliName && <p className="text-[var(--text-secondary)]">{cliName}</p>}
            {cliEmail && <p className="text-[var(--text-muted)]">{cliEmail}</p>}
            {cliPhone && <p className="text-[var(--text-muted)] tabular-nums">{cliPhone}</p>}
          </div>

          <dl className="space-y-1.5 sm:text-right">
            <div className="flex sm:justify-end gap-2">
              <dt className="text-[var(--text-muted)]">Invoice Date:</dt>
              <dd className="font-medium tabular-nums text-[var(--text-primary)]">{formatDateIN(invoice.issueDate)}</dd>
            </div>
            <div className="flex sm:justify-end gap-2">
              <dt className="text-[var(--text-muted)]">Due Date:</dt>
              <dd className="font-medium tabular-nums text-[var(--text-primary)]">{formatDateIN(invoice.dueDate)}</dd>
            </div>
            <div className="flex sm:justify-end gap-2">
              <dt className="text-[var(--text-muted)]">Billing Period:</dt>
              <dd className="font-medium tabular-nums text-[var(--text-primary)]">
                {formatDateIN(invoice.billingPeriodStart)} – {formatDateIN(invoice.billingPeriodEnd)}
              </dd>
            </div>
          </dl>
        </div>

        {invoice.status === 'cancelled' && invoice.cancellationReason && (
          <div className="rounded-[8px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] px-4 py-3 text-[12.5px] text-[var(--status-danger-text)]">
            <strong>Cancelled:</strong> {invoice.cancellationReason} ({formatDateIN(invoice.cancelledAt)})
          </div>
        )}

        {/* Line Items Table */}
        <div className="overflow-x-auto rounded-[9px] border border-[var(--border-default)]">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead className="bg-[var(--bg-subtle)]/60 text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-2.5">Description</th>
                <th className="px-3 py-2.5 text-right">Qty</th>
                <th className="px-3 py-2.5 text-right">Unit Price</th>
                <th className="px-4 py-2.5 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)]">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-[var(--text-muted)]">
                    No itemized breakdown stored for this historical summary invoice.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 text-[var(--text-primary)]">{item.description}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-[var(--text-secondary)]">{item.quantity}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-[var(--text-secondary)]">{formatINR(item.unitPricePaise)}</td>
                    <td className="px-4 py-3 text-right tabular-nums font-medium text-[var(--text-primary)]">{formatINR(item.lineTotalPaise)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Advance Milestone + Totals Summary */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          <div className="rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/40 p-4 space-y-2 text-[12.5px]">
            <p className="font-semibold text-[var(--text-primary)]">
              Advance Payment Milestone ({invoice.advancePercent ?? 50}%)
            </p>
            <p className="text-[var(--text-muted)] leading-snug">
              50% advance is a payment milestone, <strong>not</strong> an additional charge.
            </p>
            <dl className="space-y-1 pt-1">
              <div className="flex justify-between">
                <dt className="text-[var(--text-muted)]">Advance Requested</dt>
                <dd className="tabular-nums font-medium text-[var(--text-primary)]">{formatINR(summary.advanceRequiredPaise)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-muted)]">Advance Received</dt>
                <dd className="tabular-nums font-medium text-[var(--status-success-text)]">{formatINR(summary.advanceReceivedPaise)}</dd>
              </div>
              {summary.overpaymentCreditPaise > 0 && (
                <div className="flex justify-between pt-1 border-t border-[var(--border-default)]">
                  <dt className="text-[var(--status-success-text)] font-medium">Overpayment Credit</dt>
                  <dd className="tabular-nums font-semibold text-[var(--status-success-text)]">{formatINR(summary.overpaymentCreditPaise)}</dd>
                </div>
              )}
            </dl>
          </div>

          <div className="space-y-2 text-[13px]">
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatINR(invoice.subtotalPaise)}</span>
            </div>
            {invoice.discountPaise > 0 && (
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>Discount</span>
                <span className="tabular-nums">- {formatINR(invoice.discountPaise)}</span>
              </div>
            )}
            {invoice.taxRatePercent > 0 && (
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>Tax / GST ({invoice.taxRatePercent}%)</span>
                <span className="tabular-nums">{formatINR(invoice.taxPaise)}</span>
              </div>
            )}
            <div className="flex justify-between font-semibold text-[15px] text-[var(--text-primary)] border-t border-[var(--border-default)] pt-2">
              <span>Total Invoice Amount</span>
              <span className="tabular-nums">{formatINR(invoice.grandTotalPaise)}</span>
            </div>
            {summary.netCreditsPaise !== 0 && (
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>{summary.netCreditsPaise > 0 ? 'Credit Adjustments' : 'Debit Adjustments'}</span>
                <span className="tabular-nums">
                  {summary.netCreditsPaise > 0 ? '-' : '+'} {formatINR(Math.abs(summary.netCreditsPaise))}
                </span>
              </div>
            )}
            <div className="flex justify-between text-[var(--status-success-text)]">
              <span>Verified Payments Received</span>
              <span className="tabular-nums font-medium">- {formatINR(summary.totalPaidPaise)}</span>
            </div>
            <div className="flex justify-between font-bold text-[15.5px] text-[var(--text-primary)] rounded-[7px] bg-[var(--bg-subtle)] px-3 py-2">
              <span>Remaining Balance</span>
              <span className="tabular-nums">{formatINR(summary.remainingBalancePaise)}</span>
            </div>
          </div>
        </div>

        {/* Instructions & Terms */}
        <footer className="border-t border-[var(--border-default)] pt-4 space-y-2 text-[12.5px] text-[var(--text-muted)]">
          {payInst && (
            <p>
              <strong className="text-[var(--text-primary)]">Payment Instructions:</strong> {payInst}
            </p>
          )}
          <p>
            <strong className="text-[var(--text-primary)]">Terms:</strong> 50% advance before work starts, remaining balance at the end of the billing cycle.
            {invoice.notes ? ` Note: ${invoice.notes}` : ''}
          </p>
        </footer>
      </article>

      {/* Payments & Adjustments History (hidden on print) */}
      <div className="print:hidden grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="card-surface overflow-hidden">
          <div className="border-b border-[var(--border-default)] px-5 py-3.5">
            <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">Payment History</h3>
          </div>
          {payments.length === 0 ? (
            <p className="px-5 py-6 text-center text-[13px] text-[var(--text-muted)]">No payments recorded yet.</p>
          ) : (
            <ul className="divide-y divide-[var(--border-default)] text-[13px]">
              {payments.map((p) => (
                <li key={p.id} className="px-5 py-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-medium tabular-nums text-[var(--text-primary)]">{formatINR(p.amountPaise)}</p>
                    <p className="text-[11.5px] text-[var(--text-muted)]">
                      {formatDateIN(p.paymentDate)} · {PAYMENT_METHOD_LABELS[p.method]} · {PAYMENT_KIND_LABELS[p.kind]}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={p.status === 'verified' ? 'success' : p.status === 'pending' ? 'warning' : 'danger'}>{p.status}</Badge>
                    {p.status === 'verified' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          downloadPaymentReceiptPdf({
                            payment: p,
                            invoice,
                            client,
                            settings: state.settings,
                          });
                          pushToast('Receipt PDF downloaded.');
                        }}
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" /> Receipt
                      </Button>
                    )}
                    {p.status === 'pending' && (
                      <Button variant="secondary" size="sm" onClick={() => { verifyPayment(p.id); pushToast('Payment verified.'); }}>
                        Verify
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card-surface overflow-hidden">
          <div className="border-b border-[var(--border-default)] px-5 py-3.5">
            <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">Adjustments &amp; Credit Notes</h3>
          </div>
          {adjustments.length === 0 ? (
            <p className="px-5 py-6 text-center text-[13px] text-[var(--text-muted)]">No credit/debit adjustments recorded.</p>
          ) : (
            <ul className="divide-y divide-[var(--border-default)] text-[13px]">
              {adjustments.map((a) => (
                <li key={a.id} className="px-5 py-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-[var(--text-primary)]">{a.reason}</p>
                    <p className="text-[11.5px] text-[var(--text-muted)]">{formatDateIN(a.createdAt)} · By {a.performedBy}</p>
                  </div>
                  <span className={`font-semibold tabular-nums ${a.type === 'credit' ? 'text-[var(--status-success-text)]' : 'text-[var(--status-danger-text)]'}`}>
                    {a.type === 'credit' ? '-' : '+'} {formatINR(a.amountPaise)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Modals */}
      <RecordPaymentModal open={payOpen} onClose={() => setPayOpen(false)} defaultInvoiceId={invoice.id} />

      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title={`Cancel ${invoice.invoiceNumber}?`}
        description="The invoice record is preserved as Cancelled. Any linked videos are unlocked for future billing."
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelOpen(false)} disabled={cancelBusy}>Keep Invoice</Button>
            <Button variant="danger" type="submit" form="cancel-inv-form" loading={cancelBusy}>Confirm Cancel</Button>
          </>
        }
      >
        <form id="cancel-inv-form" onSubmit={handleCancel} className="space-y-3">
          <FieldWrapper id="cancel-reason" label="Cancellation Reason" required>
            <TextArea
              id="cancel-reason"
              required
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="e.g. Incorrect billing period selected; regenerating draft."
            />
          </FieldWrapper>
        </form>
      </Modal>

      <Modal
        open={adjOpen}
        onClose={() => setAdjOpen(false)}
        title="Add Adjustment / Credit Note"
        description="Adjustments preserve the issued invoice intact while cleanly updating the remaining balance."
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdjOpen(false)} disabled={adjBusy}>Cancel</Button>
            <Button variant="primary" type="submit" form="adj-form" loading={adjBusy}>Apply Adjustment</Button>
          </>
        }
      >
        <form id="adj-form" onSubmit={handleAdjustment} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <FieldWrapper id="adj-type" label="Type">
              <SelectInput id="adj-type" value={adjType} onChange={(e) => setAdjType(e.target.value as 'credit' | 'debit')}>
                <option value="credit">Credit Note (Reduces balance)</option>
                <option value="debit">Debit Adjustment (Adds charge)</option>
              </SelectInput>
            </FieldWrapper>
            <FieldWrapper id="adj-amt" label="Amount (₹)" required>
              <TextInput id="adj-amt" type="number" min="1" step="0.01" required value={adjAmount} onChange={(e) => setAdjAmount(e.target.value)} />
            </FieldWrapper>
          </div>
          <FieldWrapper id="adj-reason" label="Reason" required>
            <TextArea id="adj-reason" required value={adjReason} onChange={(e) => setAdjReason(e.target.value)} placeholder="Explain the adjustment clearly for audit history..." />
          </FieldWrapper>
        </form>
      </Modal>
    </div>
  );
}
