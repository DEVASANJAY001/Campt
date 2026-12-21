import { useEffect, useState, type FormEvent } from 'react';
import { addDays, endOfMonth, format, startOfMonth } from 'date-fns';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { FieldWrapper, SelectInput, TextArea, TextInput } from '../ui/FormField';
import { DatePicker } from '../ui/DatePicker';
import { useDataStore } from '../../store/dataStore';
import { useToast } from '../ui/Toast';
import { calculateInvoiceTotals, calculateLineTotalPaise, formatINR, rupeesToPaise } from '../../lib/money';
import { todayISO } from '../../lib/dates';

interface Props {
  open: boolean;
  onClose: () => void;
  defaultClientId?: string;
}

interface DraftLine {
  id: number;
  description: string;
  quantity: string;
  unitPriceRupees: string;
}

export function CreateInvoiceModal({ open, onClose, defaultClientId }: Props) {
  const { state, createInvoice } = useDataStore();
  const { pushToast } = useToast();

  const safeDueDays = Number(state.settings.defaultPaymentTermsDays);
  const initialDueDays = Number.isFinite(safeDueDays) && safeDueDays > 0 ? safeDueDays : 7;

  const [clientId, setClientId] = useState(defaultClientId || state.clients[0]?.id || '');
  const [periodStart, setPeriodStart] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [periodEnd, setPeriodEnd] = useState(format(endOfMonth(new Date()), 'yyyy-MM-dd'));
  const [issueDate, setIssueDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState(format(addDays(new Date(), initialDueDays), 'yyyy-MM-dd'));
  const [discountRupees, setDiscountRupees] = useState('0');
  const [taxRatePercent, setTaxRatePercent] = useState(String(state.settings.defaultTaxRatePercent || 0));
  const [status, setStatus] = useState<'draft' | 'approved' | 'sent'>('draft');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<DraftLine[]>([
    { id: 1, description: 'Video Editing (5–10 min)', quantity: '20', unitPriceRupees: '300' },
    { id: 2, description: 'YouTube Channel Management (Monthly)', quantity: '1', unitPriceRupees: '1500' },
  ]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const effectiveClientId = clientId || state.clients[0]?.id || '';
  const pkg = state.clientPackages.find((p) => p.clientId === effectiveClientId && p.isActive);

  const loadClientPackage = (nextClientId: string) => {
    setClientId(nextClientId);
    const nextPkg = state.clientPackages.find((p) => p.clientId === nextClientId && p.isActive);
    if (nextPkg) {
      const nextLines: DraftLine[] = [
        {
          id: 1,
          description: `Video Editing (${nextPkg.monthlyVideoTarget} videos)`,
          quantity: String(nextPkg.monthlyVideoTarget),
          unitPriceRupees: String(nextPkg.editingRatePaise / 100),
        },
      ];
      if (nextPkg.channelManagementFeePaise > 0) {
        nextLines.push({
          id: 2,
          description: 'YouTube Channel Management (Monthly)',
          quantity: '1',
          unitPriceRupees: String(nextPkg.channelManagementFeePaise / 100),
        });
      }
      setLines(nextLines);
    }
  };

  useEffect(() => {
    if (!open) return;
    const targetId = defaultClientId || state.clients[0]?.id;
    if (targetId) {
      loadClientPackage(targetId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultClientId]);

  const parsedItems = lines.map((l) => {
    let unitPricePaise = 0;
    try {
      unitPricePaise = rupeesToPaise(l.unitPriceRupees || 0);
    } catch {
      unitPricePaise = 0;
    }
    return {
      description: l.description,
      quantity: Math.max(0, Number(l.quantity) || 0),
      unitPricePaise,
    };
  });

  const discountPaise = (() => {
    try {
      return rupeesToPaise(discountRupees || 0);
    } catch {
      return 0;
    }
  })();

  const totals = calculateInvoiceTotals({
    items: parsedItems,
    discountPaise,
    taxRatePercent: Number(taxRatePercent) || 0,
    advancePercent: pkg?.advancePaymentPercent ?? 50,
  });

  const addLine = () => {
    setLines((prev) => [
      ...prev,
      { id: Date.now(), description: 'Custom Thumbnail', quantity: '1', unitPriceRupees: '200' },
    ]);
  };

  const removeLine = (id: number) => {
    setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== id) : prev));
  };

  const updateLine = (id: number, patch: Partial<DraftLine>) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!effectiveClientId) {
      setError('Select a client before creating an invoice.');
      return;
    }
    const validItems = parsedItems.filter((i) => i.description.trim() && i.quantity > 0);
    if (validItems.length === 0) {
      setError('Add at least one line item with description and quantity > 0.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const inv = await createInvoice({
        clientId: effectiveClientId,
        billingPeriodStart: periodStart,
        billingPeriodEnd: periodEnd,
        issueDate,
        dueDate,
        items: validItems,
        discountPaise,
        taxRatePercent: Number(taxRatePercent) || 0,
        notes,
        status,
      });
      pushToast(`Created ${inv.invoiceNumber} as ${status.toUpperCase()} (${formatINR(inv.grandTotalPaise)}).`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create invoice.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Invoice"
      description="All calculations run in integer paise. Draft invoices stay unissued until approved."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="create-invoice-form" loading={saving} disabled={state.clients.length === 0}>
            Create Invoice
          </Button>
        </>
      }
    >
      <form id="create-invoice-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        {error && (
          <div role="alert" className="rounded-[8px] border border-[#dc2626]/40 bg-[var(--status-danger-bg)] px-3 py-2 text-[12.5px] text-[var(--status-danger-text)]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FieldWrapper id="inv-client" label="Client" required>
            <SelectInput
              id="inv-client"
              value={effectiveClientId}
              onChange={(e) => loadClientPackage(e.target.value)}
            >
              {state.clients.length === 0 && <option value="">No clients yet</option>}
              {state.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.channelName} ({c.name})
                </option>
              ))}
            </SelectInput>
          </FieldWrapper>
          <FieldWrapper id="inv-status" label="Initial Status">
            <SelectInput
              id="inv-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as 'draft' | 'approved' | 'sent')}
            >
              <option value="draft">Draft (Recommended — review first)</option>
              <option value="approved">Approved</option>
              <option value="sent">Sent</option>
            </SelectInput>
          </FieldWrapper>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <FieldWrapper id="inv-ps" label="Period Start">
            <DatePicker id="inv-ps" value={periodStart} onChange={setPeriodStart} />
          </FieldWrapper>
          <FieldWrapper id="inv-pe" label="Period End">
            <DatePicker id="inv-pe" value={periodEnd} onChange={setPeriodEnd} />
          </FieldWrapper>
          <FieldWrapper id="inv-issue" label="Issue Date">
            <DatePicker id="inv-issue" value={issueDate} onChange={setIssueDate} />
          </FieldWrapper>
          <FieldWrapper id="inv-due" label="Due Date">
            <DatePicker id="inv-due" value={dueDate} onChange={setDueDate} />
          </FieldWrapper>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">Line Items</span>
            <Button variant="ghost" size="sm" onClick={addLine}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Line
            </Button>
          </div>
          <div className="space-y-2">
            {lines.map((line, idx) => {
              const p = parsedItems[idx];
              const lineTotal = calculateLineTotalPaise(p.quantity, p.unitPricePaise);
              return (
                <div
                  key={line.id}
                  className="grid grid-cols-12 gap-2 items-center rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/30 p-2"
                >
                  <div className="col-span-12 sm:col-span-5">
                    <TextInput
                      aria-label="Line description"
                      value={line.description}
                      onChange={(e) => updateLine(line.id, { description: e.target.value })}
                      placeholder="Service description"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <TextInput
                      aria-label="Quantity"
                      type="number"
                      min="1"
                      value={line.quantity}
                      onChange={(e) => updateLine(line.id, { quantity: e.target.value })}
                      placeholder="Qty"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <TextInput
                      aria-label="Unit price in INR"
                      type="number"
                      min="0"
                      value={line.unitPriceRupees}
                      onChange={(e) => updateLine(line.id, { unitPriceRupees: e.target.value })}
                      placeholder="₹ Price"
                    />
                  </div>
                  <div className="col-span-3 sm:col-span-2 text-right text-[13px] font-medium tabular-nums text-[var(--text-primary)]">
                    {formatINR(lineTotal, { compact: true })}
                  </div>
                  <div className="col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removeLine(line.id)}
                      disabled={lines.length === 1}
                      aria-label="Remove line item"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger-text)] disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <FieldWrapper id="inv-disc" label="Discount (₹)">
                <TextInput
                  id="inv-disc"
                  type="number"
                  min="0"
                  value={discountRupees}
                  onChange={(e) => setDiscountRupees(e.target.value)}
                />
              </FieldWrapper>
              <FieldWrapper id="inv-tax" label="Tax / GST (%)">
                <TextInput
                  id="inv-tax"
                  type="number"
                  min="0"
                  max="50"
                  value={taxRatePercent}
                  onChange={(e) => setTaxRatePercent(e.target.value)}
                />
              </FieldWrapper>
            </div>
            <FieldWrapper id="inv-notes" label="Notes">
              <TextArea
                id="inv-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Billing cycle notes, included revisions, etc."
              />
            </FieldWrapper>
          </div>

          <div className="rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/50 p-3.5 space-y-2 text-[13px]">
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Subtotal</span>
              <span className="tabular-nums font-medium">{formatINR(totals.subtotalPaise)}</span>
            </div>
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Discount</span>
              <span className="tabular-nums">- {formatINR(totals.discountPaise)}</span>
            </div>
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>Tax ({taxRatePercent || 0}%)</span>
              <span className="tabular-nums">{formatINR(totals.taxPaise)}</span>
            </div>
            <div className="border-t border-[var(--border-default)] pt-2 flex justify-between text-[14.5px] font-semibold text-[var(--text-primary)]">
              <span>Grand Total</span>
              <span className="tabular-nums">{formatINR(totals.grandTotalPaise)}</span>
            </div>
            <div className="flex justify-between text-[12px] text-[var(--text-muted)]">
              <span>Advance ({pkg?.advancePaymentPercent ?? 50}%)</span>
              <span className="tabular-nums">{formatINR(totals.advanceRequiredPaise)}</span>
            </div>
          </div>
        </div>
      </form>
    </Modal>
  );
}
