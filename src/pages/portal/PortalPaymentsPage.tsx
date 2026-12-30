import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CreditCard, Plus } from 'lucide-react';
import { VectorInvoiceRupee } from '../../components/brand/StudioIcons';
import { useClientPortal } from '../../store/clientPortalStore';
import { useAuthRole } from '../../store/authRoleStore';
import { getEffectiveInvoiceStatus } from '../../store/selectors';
import { submitClientPaymentReference } from '../../services/clientPortalService';
import { formatINR, rupeesToPaise } from '../../lib/money';
import { formatDateIN, todayISO } from '../../lib/dates';
import { PAYMENT_KIND_LABELS, PAYMENT_METHOD_LABELS, type PaymentKind, type PaymentMethod } from '../../types/domain';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { FieldWrapper, SelectInput, TextArea, TextInput } from '../../components/ui/FormField';
import { DatePicker } from '../../components/ui/DatePicker';
import { TableSkeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../components/ui/Toast';

export function PortalPaymentsPage() {
  const { invoices, payments, settings, loading, error } = useClientPortal();
  const { clientId, firebaseUser } = useAuthRole();
  const { pushToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [invoiceId, setInvoiceId] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('upi');
  const [kind, setKind] = useState<PaymentKind>('partial');
  const [paymentDate, setPaymentDate] = useState(todayISO());
  const [transactionRef, setTransactionRef] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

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

  const openInvoices = invoices.filter((i) => {
    const eff = getEffectiveInvoiceStatus(i);
    return eff !== 'draft' && eff !== 'cancelled' && eff !== 'paid' && i.balancePaise > 0;
  });
  const invMap = new Map(invoices.map((i) => [i.id, i]));

  const verifiedTotalPaise = payments.filter((p) => p.status === 'verified').reduce((s, p) => s + p.amountPaise, 0);
  const pendingTotalPaise = payments.filter((p) => p.status === 'pending').reduce((s, p) => s + p.amountPaise, 0);
  const outstandingPaise = openInvoices.reduce((s, i) => s + i.balancePaise, 0);

  const openSubmit = () => {
    const first = openInvoices[0];
    setInvoiceId(first?.id ?? '');
    setAmountRupees(first ? (first.balancePaise / 100).toFixed(2) : '');
    setMethod('upi');
    setKind('partial');
    setPaymentDate(todayISO());
    setTransactionRef('');
    setNotes('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!clientId || !firebaseUser) return;
    const inv = openInvoices.find((i) => i.id === invoiceId);
    if (!inv) {
      pushToast('Select an open invoice.', 'error');
      return;
    }
    const amt = Number(amountRupees);
    if (!Number.isFinite(amt) || amt <= 0) {
      pushToast('Enter a valid payment amount greater than 0.', 'error');
      return;
    }
    const normalizedRef = transactionRef.trim().toLowerCase();
    if (!normalizedRef) {
      pushToast('Enter the UPI/UTR transaction reference ID.', 'error');
      return;
    }
    const duplicate = payments.some(
      (p) => p.status !== 'rejected' && p.transactionRef.trim().toLowerCase() === normalizedRef,
    );
    if (duplicate) {
      pushToast('This transaction reference has already been submitted.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await submitClientPaymentReference({
        clientId,
        userEmail: firebaseUser.email ?? 'client',
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        amountPaise: rupeesToPaise(amt),
        method,
        kind,
        paymentDate,
        transactionRef: transactionRef.trim(),
        notes: notes.trim(),
      });
      pushToast('Payment reference submitted for verification.');
      setModalOpen(false);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to submit payment reference.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <p className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[var(--text-secondary)]">
          <VectorInvoiceRupee className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
          <span>
            <span className="font-semibold tabular-nums text-[var(--text-primary)]">{payments.length}</span>{' '}
            {payments.length === 1 ? 'payment' : 'payments'} recorded
          </span>
        </p>
        <Link
          to="/portal/invoices"
          className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--accent-primary)] hover:underline"
        >
          View Invoices
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Unified 3-Column Summary Strip */}
      <section aria-label="Payment totals" className="card-warm overflow-hidden">
        <div className="grid grid-cols-3 divide-x divide-[var(--border-default)]">
          <div className="p-3.5 sm:p-4">
            <p className="text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Verified
            </p>
            <p className="mt-1 text-[15px] sm:text-[20px] font-semibold tabular-nums text-[var(--status-success-text)] truncate">
              {formatINR(verifiedTotalPaise, { compact: true })}
            </p>
          </div>
          <div className="p-3.5 sm:p-4">
            <p className="text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Pending
            </p>
            <p className="mt-1 text-[15px] sm:text-[20px] font-semibold tabular-nums text-[var(--status-warning-text)] truncate">
              {formatINR(pendingTotalPaise, { compact: true })}
            </p>
          </div>
          <div className="p-3.5 sm:p-4">
            <p className="text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Outstanding
            </p>
            <p className="mt-1 text-[15px] sm:text-[20px] font-semibold tabular-nums text-[var(--text-primary)] truncate">
              {formatINR(outstandingPaise, { compact: true })}
            </p>
          </div>
        </div>
      </section>

      {/* Action bar */}
      <div className="card-warm flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13px] text-[var(--text-secondary)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <VectorInvoiceRupee className="h-4 w-4" />
          </span>
          <span className="leading-snug">
            Only verified payments reduce your invoice balance.
          </span>
        </div>
        {openInvoices.length > 0 && (
          <Button variant="primary" size="sm" onClick={openSubmit}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Submit Payment
          </Button>
        )}
      </div>

      {payments.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No payments recorded yet"
          description="Share your UPI or bank reference after paying an invoice."
          actionLabel={openInvoices.length > 0 ? 'Submit Payment' : undefined}
          onAction={openInvoices.length > 0 ? openSubmit : undefined}
        />
      ) : (
        <>
          {/* Mobile Payment Cards */}
          <div className="space-y-3 md:hidden">
            {payments.map((p) => {
              const badgeTone = p.status === 'verified' ? 'success' : p.status === 'pending' ? 'warning' : 'danger';
              const badgeLabel = p.status === 'pending' ? 'Pending' : p.status === 'verified' ? 'Verified' : 'Rejected';
              return (
                <article key={p.id} className="card-surface p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[14.5px] font-semibold tabular-nums text-[var(--text-primary)]">
                        {invMap.get(p.invoiceId)?.invoiceNumber ?? 'Invoice'}
                      </p>
                      <p className="text-[12px] text-[var(--text-muted)] tabular-nums">
                        {formatDateIN(p.paymentDate)} · {PAYMENT_METHOD_LABELS[p.method]}
                      </p>
                    </div>
                    <Badge tone={badgeTone}>{badgeLabel}</Badge>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 pt-1 border-t border-[var(--border-default)]">
                    <span className="font-mono text-[11.5px] text-[var(--text-muted)] truncate">
                      {p.transactionRef}
                    </span>
                    <span className="text-[16px] font-semibold tabular-nums text-[var(--text-primary)] shrink-0">
                      {formatINR(p.amountPaise)}
                    </span>
                  </div>
                  {p.status === 'rejected' && p.rejectionReason && (
                    <p className="text-[12px] text-[var(--status-danger-text)]">{p.rejectionReason}</p>
                  )}
                </article>
              );
            })}
          </div>

          {/* Desktop Payments Table */}
          <div className="hidden md:block card-surface overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-warm-tint)]/75 text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-3 py-3">Invoice</th>
                  <th className="px-3 py-3">Method</th>
                  <th className="px-3 py-3">Reference ID</th>
                  <th className="px-3 py-3 text-right">Amount</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)] text-[13px]">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-[var(--bg-hover)]/65 transition-colors">
                    <td className="px-5 py-3 tabular-nums text-[var(--text-muted)] whitespace-nowrap">{formatDateIN(p.paymentDate)}</td>
                    <td className="px-3 py-3 tabular-nums font-semibold text-[var(--text-primary)]">
                      {invMap.get(p.invoiceId)?.invoiceNumber ?? '—'}
                    </td>
                    <td className="px-3 py-3 text-[var(--text-secondary)]">
                      {PAYMENT_METHOD_LABELS[p.method]} · {PAYMENT_KIND_LABELS[p.kind]}
                    </td>
                    <td className="px-3 py-3 font-mono text-[12px] text-[var(--text-muted)]">{p.transactionRef}</td>
                    <td className="px-3 py-3 text-right tabular-nums font-semibold text-[var(--text-primary)]">{formatINR(p.amountPaise)}</td>
                    <td className="px-5 py-3">
                      <Badge tone={p.status === 'verified' ? 'success' : p.status === 'pending' ? 'warning' : 'danger'}>
                        {p.status === 'pending' ? 'Pending Verification' : p.status === 'verified' ? 'Verified' : 'Rejected'}
                      </Badge>
                      {p.status === 'rejected' && p.rejectionReason && (
                        <p className="mt-0.5 text-[11.5px] text-[var(--status-danger-text)]">{p.rejectionReason}</p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Submit Payment Reference"
        description="Paid via UPI or bank transfer? Share the reference ID for quick verification."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={submitting}>Cancel</Button>
            <Button variant="primary" type="submit" form="portal-pay-form" loading={submitting}>
              Submit for Verification
            </Button>
          </>
        }
      >
        <form id="portal-pay-form" onSubmit={handleSubmit} className="space-y-4">
          {settings.paymentInstructions && (
            <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-warm-tint)]/60 p-3 text-[12.5px] text-[var(--text-secondary)]">
              <strong className="text-[var(--text-primary)] block mb-0.5">Payment Details</strong>
              {settings.paymentInstructions}
            </div>
          )}

          <FieldWrapper id="pay-inv" label="Invoice" required>
            <SelectInput
              id="pay-inv"
              value={invoiceId}
              onChange={(e) => {
                setInvoiceId(e.target.value);
                const found = openInvoices.find((i) => i.id === e.target.value);
                if (found) setAmountRupees((found.balancePaise / 100).toFixed(2));
              }}
            >
              {openInvoices.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.invoiceNumber} — Balance {formatINR(inv.balancePaise)}
                </option>
              ))}
            </SelectInput>
          </FieldWrapper>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FieldWrapper id="pay-amt" label="Amount Paid (INR)" required>
              <TextInput
                id="pay-amt"
                type="number"
                min="1"
                step="0.01"
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                required
              />
            </FieldWrapper>
            <FieldWrapper id="pay-date" label="Payment Date" required>
              <DatePicker id="pay-date" required value={paymentDate} onChange={setPaymentDate} />
            </FieldWrapper>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FieldWrapper id="pay-method" label="Payment Method">
              <SelectInput id="pay-method" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="cash">Cash</option>
                <option value="cheque">Cheque</option>
                <option value="other">Other</option>
              </SelectInput>
            </FieldWrapper>
            <FieldWrapper id="pay-kind" label="Payment Type">
              <SelectInput id="pay-kind" value={kind} onChange={(e) => setKind(e.target.value as PaymentKind)}>
                <option value="advance">Advance</option>
                <option value="partial">Partial Payment</option>
                <option value="final">Final Payment</option>
              </SelectInput>
            </FieldWrapper>
          </div>

          <FieldWrapper id="pay-ref" label="Transaction / UTR Reference ID" required>
            <TextInput
              id="pay-ref"
              placeholder="e.g. UPI428910384712"
              value={transactionRef}
              onChange={(e) => setTransactionRef(e.target.value)}
              required
            />
          </FieldWrapper>

          <FieldWrapper id="pay-notes" label="Notes (optional)">
            <TextArea id="pay-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional reference note" />
          </FieldWrapper>
        </form>
      </Modal>
    </div>
  );
}
