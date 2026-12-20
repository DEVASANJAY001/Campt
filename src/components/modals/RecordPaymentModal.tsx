import { useEffect, useState, type FormEvent } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { FieldWrapper, SelectInput, TextInput } from '../ui/FormField';
import { DatePicker } from '../ui/DatePicker';
import { useDataStore } from '../../store/dataStore';
import { useToast } from '../ui/Toast';
import { formatINR, rupeesToPaise } from '../../lib/money';
import { todayISO } from '../../lib/dates';
import { validatePaymentInput } from '../../lib/paymentRules';
import type { PaymentKind, PaymentMethod } from '../../types/domain';

interface Props {
  open: boolean;
  onClose: () => void;
  defaultInvoiceId?: string;
}

export function RecordPaymentModal({ open, onClose, defaultInvoiceId }: Props) {
  const { state, recordPayment } = useDataStore();
  const { pushToast } = useToast();

  const payableInvoices = state.invoices.filter(
    (inv) => inv.status !== 'cancelled' && inv.status !== 'paid' && inv.balancePaise > 0,
  );

  const [clientId, setClientId] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('upi');
  const [kind, setKind] = useState<PaymentKind>('partial');
  const [paymentDate, setPaymentDate] = useState(todayISO());
  const [transactionRef, setTransactionRef] = useState('');
  const [notes, setNotes] = useState('');
  const [verifyImmediately, setVerifyImmediately] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const targetInv =
      (defaultInvoiceId && state.invoices.find((i) => i.id === defaultInvoiceId)) ||
      payableInvoices[0];
    setClientId(targetInv?.clientId || state.clients[0]?.id || '');
    setInvoiceId(targetInv?.id || '');
    setAmountRupees(targetInv ? String(targetInv.balancePaise / 100) : '');
    setMethod('upi');
    setKind('partial');
    setPaymentDate(todayISO());
    setTransactionRef('');
    setNotes('');
    setVerifyImmediately(false);
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultInvoiceId]);

  const clientInvoices = payableInvoices.filter((inv) => !clientId || inv.clientId === clientId);
  const selectedInvoice = state.invoices.find((i) => i.id === invoiceId);
  const selectedClient = selectedInvoice
    ? state.clients.find((c) => c.id === selectedInvoice.clientId)
    : undefined;

  const handleClientChange = (nextClientId: string) => {
    setClientId(nextClientId);
    const first = payableInvoices.find((i) => i.clientId === nextClientId);
    setInvoiceId(first?.id || '');
    setAmountRupees(first ? String(first.balancePaise / 100) : '');
  };

  const handleInvoiceChange = (nextId: string) => {
    setInvoiceId(nextId);
    const inv = state.invoices.find((i) => i.id === nextId);
    if (inv) {
      setClientId(inv.clientId);
      setAmountRupees(String(inv.balancePaise / 100));
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    let amountPaise = 0;
    try {
      amountPaise = rupeesToPaise(amountRupees);
    } catch {
      setError('Enter a valid amount in INR.');
      return;
    }

    const check = validatePaymentInput({
      invoice: selectedInvoice,
      clientId,
      amountPaise,
      transactionRef,
      existingPayments: state.payments,
    });
    if (!check.ok) {
      setError(check.error);
      return;
    }

    const res = recordPayment({
      invoiceId,
      amountPaise,
      method,
      kind,
      paymentDate,
      transactionRef,
      notes,
      verifyImmediately,
    });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    pushToast(
      verifyImmediately
        ? `Recorded & verified ${formatINR(amountPaise)} for ${selectedInvoice?.invoiceNumber}.`
        : `Logged ${formatINR(amountPaise)} as Pending Verification.`,
    );
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record Manual Payment"
      description="Only verified payments reduce invoice balances. Multiple partial payments per invoice are supported."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="record-payment-form" disabled={payableInvoices.length === 0}>
            Save Payment
          </Button>
        </>
      }
    >
      <form id="record-payment-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        {error && (
          <div role="alert" className="rounded-[8px] border border-[#dc2626]/40 bg-[var(--status-danger-bg)] px-3 py-2 text-[12.5px] text-[var(--status-danger-text)]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FieldWrapper id="pay-cli" label="Client" required>
            <SelectInput id="pay-cli" value={clientId} onChange={(e) => handleClientChange(e.target.value)}>
              {state.clients.length === 0 && <option value="">No clients</option>}
              {state.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.channelName} ({c.name})
                </option>
              ))}
            </SelectInput>
          </FieldWrapper>

          <FieldWrapper id="pay-inv" label="Open Invoice" required>
            <SelectInput id="pay-inv" value={invoiceId} onChange={(e) => handleInvoiceChange(e.target.value)}>
              {clientInvoices.length === 0 && <option value="">No unpaid invoices for client</option>}
              {clientInvoices.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.invoiceNumber} (Bal: {formatINR(inv.balancePaise, { compact: true })})
                </option>
              ))}
            </SelectInput>
          </FieldWrapper>
        </div>

        {selectedInvoice && (
          <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/50 px-3.5 py-2.5 text-[12.5px] flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-medium text-[var(--text-primary)]">{selectedClient?.channelName}</p>
              <p className="text-[var(--text-muted)] tabular-nums">
                Total {formatINR(selectedInvoice.grandTotalPaise)} · Advance req.{' '}
                {formatINR(selectedInvoice.advanceRequiredPaise)} · Paid {formatINR(selectedInvoice.amountPaidPaise)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] uppercase tracking-wide text-[var(--text-muted)]">Balance</p>
              <p className="text-[14px] font-semibold text-[var(--text-primary)] tabular-nums">
                {formatINR(selectedInvoice.balancePaise)}
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FieldWrapper id="pay-amount" label="Amount (₹)" required>
            <TextInput
              id="pay-amount"
              type="number"
              min="1"
              step="0.01"
              value={amountRupees}
              onChange={(e) => setAmountRupees(e.target.value)}
              placeholder="3750"
            />
          </FieldWrapper>
          <FieldWrapper id="pay-date" label="Payment Date" required>
            <DatePicker
              id="pay-date"
              required
              value={paymentDate}
              onChange={setPaymentDate}
            />
          </FieldWrapper>
          <FieldWrapper id="pay-method" label="Payment Method">
            <SelectInput
              id="pay-method"
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
            >
              <option value="upi">UPI</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="cash">Cash</option>
              <option value="cheque">Cheque</option>
              <option value="other">Other</option>
            </SelectInput>
          </FieldWrapper>
          <FieldWrapper id="pay-kind" label="Payment Type">
            <SelectInput
              id="pay-kind"
              value={kind}
              onChange={(e) => setKind(e.target.value as PaymentKind)}
            >
              <option value="advance">Advance</option>
              <option value="partial">Partial Payment</option>
              <option value="final">Final Payment</option>
              <option value="full">Full Settlement</option>
            </SelectInput>
          </FieldWrapper>
        </div>

        <FieldWrapper
          id="pay-ref"
          label="Transaction / Reference ID"
          helper="Used to prevent duplicate payment records."
        >
          <TextInput
            id="pay-ref"
            value={transactionRef}
            onChange={(e) => setTransactionRef(e.target.value)}
            placeholder="e.g. UTR629182736455 or Cheque #44012"
          />
        </FieldWrapper>

        <FieldWrapper id="pay-notes" label="Notes (Optional)">
          <TextInput
            id="pay-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Bank name, payer details..."
          />
        </FieldWrapper>

        <label className="flex items-start gap-2.5 rounded-[8px] border border-[var(--border-default)] px-3 py-2.5 cursor-pointer hover:bg-[var(--bg-subtle)]/40">
          <input
            type="checkbox"
            checked={verifyImmediately}
            onChange={(e) => setVerifyImmediately(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent-primary)]"
          />
          <span className="text-[12.5px] leading-snug">
            <strong className="font-medium text-[var(--text-primary)]">Verify immediately &amp; generate receipt</strong>
            <span className="block text-[var(--text-muted)]">
              Leave unchecked to save as <strong>Pending Verification</strong> until confirmed against your bank statement.
            </span>
          </span>
        </label>
      </form>
    </Modal>
  );
}
