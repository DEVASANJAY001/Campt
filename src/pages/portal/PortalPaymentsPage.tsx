import { useState, type FormEvent } from 'react';
import { CreditCard, Plus, Info } from 'lucide-react';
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
    return <p className="py-12 text-center text-[13.5px] text-[var(--text-muted)]">Loading payment history...</p>;
  }
  if (error) {
    return (
      <div role="alert" className="rounded-[9px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] p-4 text-[13px] text-[var(--status-danger-text)]">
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
      pushToast('Payment reference submitted for admin verification.');
      setModalOpen(false);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to submit payment reference.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card-surface p-4">
          <p className="text-[12px] font-medium text-[var(--text-muted)]">Confirmed (Verified)</p>
          <p className="mt-1 text-[22px] font-semibold tabular-nums text-[var(--status-success-text)]">{formatINR(verifiedTotalPaise)}</p>
        </div>
        <div className="card-surface p-4">
          <p className="text-[12px] font-medium text-[var(--text-muted)]">Pending Verification</p>
          <p className="mt-1 text-[22px] font-semibold tabular-nums text-[var(--status-warning-text)]">{formatINR(pendingTotalPaise)}</p>
        </div>
        <div className="card-surface p-4">
          <p className="text-[12px] font-medium text-[var(--text-muted)]">Outstanding Balance</p>
          <p className="mt-1 text-[22px] font-semibold tabular-nums text-[var(--text-primary)]">{formatINR(outstandingPaise)}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/50 px-4 py-3 text-[12.5px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <Info className="h-4 w-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
          Submitted references stay &ldquo;Pending Verification&rdquo; until confirmed by our studio admin. Only verified payments reduce your invoice balance.
        </span>
        {openInvoices.length > 0 && (
          <Button variant="primary" size="sm" onClick={openSubmit}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Submit Payment Reference
          </Button>
        )}
      </div>

      {payments.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No payments recorded yet"
          description="Submit your UPI/bank transfer reference after paying an invoice, and track verification here."
          actionLabel={openInvoices.length > 0 ? 'Submit Payment Reference' : undefined}
          onAction={openInvoices.length > 0 ? openSubmit : undefined}
        />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)]/50 text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                <th className="px-5 py-3">Date</th>
                <th className="px-3 py-3">Invoice</th>
                <th className="px-3 py-3 hidden sm:table-cell">Method</th>
                <th className="px-3 py-3 hidden md:table-cell">Reference ID</th>
                <th className="px-3 py-3 text-right">Amount</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)] text-[13px]">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3 tabular-nums text-[var(--text-muted)] whitespace-nowrap">{formatDateIN(p.paymentDate)}</td>
                  <td className="px-3 py-3 tabular-nums font-medium text-[var(--text-primary)]">
                    {invMap.get(p.invoiceId)?.invoiceNumber ?? '—'}
                  </td>
                  <td className="px-3 py-3 text-[var(--text-secondary)] hidden sm:table-cell">
                    {PAYMENT_METHOD_LABELS[p.method]} · {PAYMENT_KIND_LABELS[p.kind]}
                  </td>
                  <td className="px-3 py-3 font-mono text-[12px] text-[var(--text-muted)] hidden md:table-cell">{p.transactionRef}</td>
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
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Submit Payment Reference"
        description="Already paid via UPI or Bank Transfer? Share the reference so our admin can verify and issue your receipt."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={submitting}>Cancel</Button>
            <Button variant="primary" type="submit" form="portal-pay-form" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit for Verification'}
            </Button>
          </>
        }
      >
        <form id="portal-pay-form" onSubmit={handleSubmit} className="space-y-4">
          {settings.paymentInstructions && (
            <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/50 p-3 text-[12.5px] text-[var(--text-secondary)]">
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
            <TextArea id="pay-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Any helpful reference details" />
          </FieldWrapper>
        </form>
      </Modal>
    </div>
  );
}
