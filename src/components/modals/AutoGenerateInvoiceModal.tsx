import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { addDays, format } from 'date-fns';
import { AlertTriangle, ShieldCheck, Plus, Trash2, Calculator } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { FieldWrapper, SelectInput, TextInput } from '../ui/FormField';
import { DatePicker } from '../ui/DatePicker';
import { Badge } from '../ui/Badge';
import { useDataStore } from '../../store/dataStore';
import { useToast } from '../ui/Toast';
import { formatINR, rupeesToPaise } from '../../lib/money';
import { todayISO } from '../../lib/dates';
import { buildAutoDraftPreview, computeClientBillingPeriod } from '../../lib/billingRules';

interface AddonDraft {
  id: number;
  serviceId?: string;
  description: string;
  quantity: string;
  unitPriceRupees: string;
}

export function AutoGenerateInvoiceModal({
  open,
  onClose,
  defaultClientId,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  defaultClientId?: string;
  onCreated?: (invoiceId: string) => void;
}) {
  const { state, createInvoice } = useDataStore();
  const { pushToast } = useToast();

  const activeClients = state.clients.filter((c) => c.accountStatus !== 'archived');
  const addonCatalog = state.services.filter((s) => s.category === 'addon' && s.isActive);

  const [clientId, setClientId] = useState(defaultClientId || activeClients[0]?.id || '');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [includeManagementFee, setIncludeManagementFee] = useState(true);
  const [discountRupees, setDiscountRupees] = useState('0');
  const [taxRatePercent, setTaxRatePercent] = useState(String(state.settings.defaultTaxRatePercent || 0));
  const [addons, setAddons] = useState<AddonDraft[]>([]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const syncPeriodForClient = (cid: string) => {
    const cli = state.clients.find((c) => c.id === cid);
    const period = computeClientBillingPeriod(cli?.billingCycleStartDay ?? 1, new Date());
    setPeriodStart(period.start);
    setPeriodEnd(period.end);
    setError(null);
  };

  useEffect(() => {
    if (!open) return;
    const targetId = defaultClientId || activeClients[0]?.id || '';
    setClientId(targetId);
    setAddons([]);
    setDiscountRupees('0');
    setTaxRatePercent(String(state.settings.defaultTaxRatePercent || 0));
    setIncludeManagementFee(true);
    setNotes('');
    setError(null);
    if (targetId) syncPeriodForClient(targetId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultClientId]);

  const parsedAddons = addons.map((a) => {
    let unitPricePaise = 0;
    try {
      unitPricePaise = rupeesToPaise(a.unitPriceRupees || 0);
    } catch {
      unitPricePaise = 0;
    }
    return {
      serviceId: a.serviceId,
      description: a.description,
      quantity: Math.max(0, Number(a.quantity) || 0),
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

  const preview = useMemo(() => {
    if (!clientId || !periodStart || !periodEnd) return null;
    try {
      return buildAutoDraftPreview({
        state,
        clientId,
        periodStart,
        periodEnd,
        includeManagementFee,
        extraAddons: parsedAddons,
        discountPaise,
        taxRatePercent: Number(taxRatePercent) || 0,
      });
    } catch {
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, clientId, periodStart, periodEnd, includeManagementFee, discountPaise, taxRatePercent, addons]);

  const addAddonRow = () => {
    const srv = addonCatalog[0];
    const override = srv && preview?.packageUsed?.serviceRateOverrides?.[srv.id];
    const ratePaise = typeof override === 'number' ? override : (srv?.defaultPricePaise ?? 20000);
    setAddons((prev) => [
      ...prev,
      {
        id: Date.now(),
        serviceId: srv?.id,
        description: srv?.name ?? 'Additional Service',
        quantity: '1',
        unitPriceRupees: String(ratePaise / 100),
      },
    ]);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!preview) {
      setError('Select a client and valid billing period.');
      return;
    }
    if (preview.duplicateInvoice) {
      setError(
        `Duplicate blocked: active invoice ${preview.duplicateInvoice.invoiceNumber} already exists for this billing period.`,
      );
      return;
    }
    if (preview.lines.length === 0) {
      setError('No billable videos, management fee, or add-on items to invoice.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const inv = await createInvoice({
        clientId,
        billingPeriodStart: periodStart,
        billingPeriodEnd: periodEnd,
        issueDate: todayISO(),
        dueDate: format(addDays(new Date(), preview.client.paymentDueDays || 7), 'yyyy-MM-dd'),
        items: preview.lines.map((l) => ({
          serviceId: l.serviceId,
          videoIds: l.videoIds,
          revisionId: l.revisionId,
          description: l.description,
          quantity: l.quantity,
          unitPricePaise: l.unitPricePaise,
        })),
        discountPaise,
        taxRatePercent: Number(taxRatePercent) || 0,
        advancePercent: preview.packageUsed?.advancePaymentPercent ?? 50,
        notes:
          notes.trim() ||
          `Monthly draft generated for ${preview.eligibleVideos.length} billable video(s). Please review before approving.`,
        status: 'draft',
        enforcePeriodUniqueness: true,
      });
      pushToast(`Generated DRAFT ${inv.invoiceNumber} (${formatINR(inv.grandTotalPaise)}). Review before sending.`);
      onCreated?.(inv.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate draft invoice.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Generate Monthly Draft Invoice"
      description="Pulls strictly Billable non-invoiced videos, historical client rates, and approved extra revisions. Always creates a DRAFT for review."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            form="auto-inv-form"
            loading={saving}
            disabled={!preview || Boolean(preview.duplicateInvoice) || preview.lines.length === 0}
          >
            <Calculator className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Generate Draft Invoice
          </Button>
        </>
      }
    >
      <form id="auto-inv-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div role="alert" className="rounded-[8px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] px-3 py-2.5 text-[12.5px] text-[var(--status-danger-text)]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <FieldWrapper id="auto-cli" label="Client" required>
            <SelectInput
              id="auto-cli"
              value={clientId}
              onChange={(e) => {
                setClientId(e.target.value);
                syncPeriodForClient(e.target.value);
              }}
            >
              {activeClients.length === 0 && <option value="">No active clients</option>}
              {activeClients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.channelName} (Day {c.billingCycleStartDay})
                </option>
              ))}
            </SelectInput>
          </FieldWrapper>
          <FieldWrapper id="auto-ps" label="Cycle Start" required>
            <DatePicker id="auto-ps" required value={periodStart} onChange={setPeriodStart} />
          </FieldWrapper>
          <FieldWrapper id="auto-pe" label="Cycle End" required>
            <DatePicker id="auto-pe" required value={periodEnd} onChange={setPeriodEnd} />
          </FieldWrapper>
        </div>

        {preview?.duplicateInvoice && (
          <div className="flex items-start gap-2 rounded-[8px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] p-3 text-[12.5px] text-[var(--status-danger-text)]">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              An active invoice (<strong>{preview.duplicateInvoice.invoiceNumber}</strong>) already exists for this client and billing period. Cancel it first or choose a different period.
            </span>
          </div>
        )}

        {preview && (
          <div className="rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/40 p-3.5 space-y-2 text-[12.5px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[var(--status-success-dot)]" aria-hidden="true" />
                Billable Eligibility Audit ({preview.eligibleVideos.length} videos included)
              </span>
              {preview.packageUsed && (
                <Badge tone="info" dot={false}>
                  Pkg: ₹{(preview.packageUsed.editingRatePaise / 100).toFixed(0)}/vid · ₹{(preview.packageUsed.channelManagementFeePaise / 100).toFixed(0)} mgmt
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap gap-3 text-[12px] text-[var(--text-muted)]">
              <span>Skipped — Not Reviewed: <strong>{preview.skippedCounts.notReviewed}</strong></span>
              <span>Non-Billable: <strong>{preview.skippedCounts.nonBillable}</strong></span>
              <span>On Hold: <strong>{preview.skippedCounts.onHold}</strong></span>
              <span>Already Invoiced: <strong>{preview.skippedCounts.alreadyInvoiced}</strong></span>
            </div>
          </div>
        )}

        <label className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)] cursor-pointer">
          <input
            type="checkbox"
            checked={includeManagementFee}
            onChange={(e) => setIncludeManagementFee(e.target.checked)}
            className="h-4 w-4 rounded accent-[var(--accent-primary)]"
          />
          Include monthly YouTube Channel Management fee ({formatINR(preview?.packageUsed?.channelManagementFeePaise ?? 150000, { compact: true })})
        </label>

        {/* Optional Approved Additional Services */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">
              Approved Additional Services
            </span>
            <Button variant="ghost" size="sm" onClick={addAddonRow}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add Service
            </Button>
          </div>
          {addons.map((a) => (
            <div key={a.id} className="grid grid-cols-12 gap-2 items-center">
              <div className="col-span-6">
                <TextInput
                  aria-label="Additional service description"
                  value={a.description}
                  onChange={(e) =>
                    setAddons((prev) => prev.map((x) => (x.id === a.id ? { ...x, description: e.target.value } : x)))
                  }
                />
              </div>
              <div className="col-span-2">
                <TextInput
                  aria-label="Quantity"
                  type="number"
                  min="1"
                  value={a.quantity}
                  onChange={(e) =>
                    setAddons((prev) => prev.map((x) => (x.id === a.id ? { ...x, quantity: e.target.value } : x)))
                  }
                />
              </div>
              <div className="col-span-3">
                <TextInput
                  aria-label="Unit price (₹)"
                  type="number"
                  min="0"
                  value={a.unitPriceRupees}
                  onChange={(e) =>
                    setAddons((prev) => prev.map((x) => (x.id === a.id ? { ...x, unitPriceRupees: e.target.value } : x)))
                  }
                />
              </div>
              <div className="col-span-1 flex justify-end">
                <button
                  type="button"
                  aria-label="Remove add-on"
                  onClick={() => setAddons((prev) => prev.filter((x) => x.id !== a.id))}
                  className="text-[var(--text-muted)] hover:text-[var(--status-danger-text)]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Preview Table */}
        {preview && preview.lines.length > 0 && (
          <div className="rounded-[9px] border border-[var(--border-default)] overflow-hidden">
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead className="bg-[var(--bg-subtle)]/50 text-[11px] uppercase text-[var(--text-muted)]">
                <tr>
                  <th className="px-3.5 py-2">Line Item</th>
                  <th className="px-2 py-2 text-right">Qty</th>
                  <th className="px-2 py-2 text-right">Unit</th>
                  <th className="px-3.5 py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {preview.lines.map((line, i) => (
                  <tr key={i}>
                    <td className="px-3.5 py-2 text-[var(--text-primary)]">{line.description}</td>
                    <td className="px-2 py-2 text-right tabular-nums text-[var(--text-secondary)]">{line.quantity}</td>
                    <td className="px-2 py-2 text-right tabular-nums text-[var(--text-secondary)]">{formatINR(line.unitPricePaise, { compact: true })}</td>
                    <td className="px-3.5 py-2 text-right tabular-nums font-medium text-[var(--text-primary)]">{formatINR(line.lineTotalPaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
          <div className="grid grid-cols-2 gap-3">
            <FieldWrapper id="auto-disc" label="Discount (₹)">
              <TextInput id="auto-disc" type="number" min="0" value={discountRupees} onChange={(e) => setDiscountRupees(e.target.value)} />
            </FieldWrapper>
            <FieldWrapper id="auto-tax" label="Tax / GST (%)">
              <TextInput id="auto-tax" type="number" min="0" max="50" value={taxRatePercent} onChange={(e) => setTaxRatePercent(e.target.value)} />
            </FieldWrapper>
            <FieldWrapper id="auto-notes" label="Notes" className="col-span-2">
              <TextInput id="auto-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional draft note" />
            </FieldWrapper>
          </div>
          {preview && (
            <div className="rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/50 p-3.5 space-y-1.5 text-[13px]">
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatINR(preview.totals.subtotalPaise)}</span>
              </div>
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>Discount</span>
                <span className="tabular-nums">- {formatINR(preview.totals.discountPaise)}</span>
              </div>
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>Tax ({taxRatePercent || 0}%)</span>
                <span className="tabular-nums">{formatINR(preview.totals.taxPaise)}</span>
              </div>
              <div className="flex justify-between font-semibold text-[14.5px] text-[var(--text-primary)] border-t border-[var(--border-default)] pt-1.5">
                <span>Total Charges</span>
                <span className="tabular-nums">{formatINR(preview.totals.grandTotalPaise)}</span>
              </div>
              <p className="text-[11.5px] text-[var(--text-muted)] pt-0.5 tabular-nums">
                {preview.packageUsed?.advancePaymentPercent ?? 50}% advance milestone: {formatINR(preview.totals.advanceRequiredPaise)} (not an extra charge)
              </p>
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}
