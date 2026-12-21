import { useState, type FormEvent } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useDataStore } from '../../store/dataStore';
import { useToast } from '../ui/Toast';
import { rupeesToPaise } from '../../lib/money';
import { todayISO } from '../../lib/dates';
import {
  validateClientForm,
  type ClientFormValues,
  type ClientValidationErrors,
} from '../../lib/clientRules';
import { ClientFormFields } from '../clients/ClientFormFields';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated?: (clientId: string) => void;
}

export function AddClientModal({ open, onClose, onCreated }: Props) {
  const { state, addClient } = useDataStore();
  const { pushToast } = useToast();

  // Pull defaults from configured service catalog rather than hardcoding business logic
  const editingSrv = state.services.find((s) => s.code === 'VIDEO_EDIT');
  const mgmtSrv = state.services.find((s) => s.code === 'YT_MGMT');
  const addonServices = state.services.filter((s) => s.category === 'addon' && s.isActive);

  const initialValues = (): ClientFormValues => ({
    name: '',
    channelName: '',
    email: '',
    phone: '',
    youtubeChannelUrl: '',
    serviceStartDate: todayISO(),
    billingCycleStartDay: '1',
    paymentDueDays: String(state.settings.defaultPaymentTermsDays || 7),
    monthlyVideoTarget: '20',
    editingRateRupees: String((editingSrv?.defaultPricePaise ?? 30000) / 100),
    channelManagementFeeRupees: String((mgmtSrv?.defaultPricePaise ?? 150000) / 100),
    advancePaymentPercent: '50',
    serviceRateOverridesRupees: {},
    notes: '',
  });

  const [values, setValues] = useState<ClientFormValues>(initialValues);
  const [errors, setErrors] = useState<ClientValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleClose = () => {
    setValues(initialValues());
    setErrors({});
    setSubmitError(null);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validation = validateClientForm(values);
    setErrors(validation);
    setSubmitError(null);
    if (Object.keys(validation).length > 0) return;

    const serviceRateOverrides: Record<string, number> = {};
    for (const [serviceId, val] of Object.entries(values.serviceRateOverridesRupees)) {
      if (val.trim() !== '') {
        serviceRateOverrides[serviceId] = rupeesToPaise(val);
      }
    }

    setSaving(true);
    try {
      const client = await addClient({
        name: values.name,
        channelName: values.channelName,
        email: values.email,
        phone: values.phone,
        youtubeChannelUrl: values.youtubeChannelUrl,
        serviceStartDate: values.serviceStartDate,
        billingCycleStartDay: Number(values.billingCycleStartDay),
        paymentDueDays: Number(values.paymentDueDays),
        monthlyVideoTarget: Number(values.monthlyVideoTarget),
        editingRatePaise: rupeesToPaise(values.editingRateRupees),
        channelManagementFeePaise: rupeesToPaise(values.channelManagementFeeRupees),
        advancePaymentPercent: Number(values.advancePaymentPercent),
        serviceRateOverrides,
        notes: values.notes,
      });
      pushToast(`Added client "${client.channelName}".`);
      onCreated?.(client.id);
      handleClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save client. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Add Client"
      description="Create a creator account with configurable per-client INR pricing and billing preferences."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="add-client-form" loading={saving}>
            Save Client
          </Button>
        </>
      }
    >
      <form id="add-client-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        {submitError && (
          <div
            role="alert"
            className="rounded-[8px] border border-[#dc2626]/40 bg-[var(--status-danger-bg)] px-3 py-2 text-[12.5px] text-[var(--status-danger-text)]"
          >
            {submitError}
          </div>
        )}
        <ClientFormFields
          idPrefix="add-client"
          values={values}
          errors={errors}
          addonServices={addonServices}
          defaultManagementFeeRupees={String((mgmtSrv?.defaultPricePaise ?? 150000) / 100)}
          onChange={(patch) => setValues((prev) => ({ ...prev, ...patch }))}
        />
      </form>
    </Modal>
  );
}
