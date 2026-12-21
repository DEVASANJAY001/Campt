import { useEffect, useState, type FormEvent } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useDataStore } from '../../store/dataStore';
import { useToast } from '../ui/Toast';
import { rupeesToPaise } from '../../lib/money';
import {
  hasPackagePricingChanged,
  validateClientForm,
  type ClientFormValues,
  type ClientValidationErrors,
} from '../../lib/clientRules';
import { ClientFormFields } from '../clients/ClientFormFields';
import type { AccountStatus, Client, ClientPackage } from '../../types/domain';

interface Props {
  open: boolean;
  onClose: () => void;
  client: Client | null;
  activePackage?: ClientPackage;
}

function toFormValues(client: Client, pkg?: ClientPackage): ClientFormValues {
  const overrides: Record<string, string> = {};
  if (pkg?.serviceRateOverrides) {
    for (const [k, v] of Object.entries(pkg.serviceRateOverrides)) {
      overrides[k] = String(v / 100);
    }
  }
  return {
    name: client.name,
    channelName: client.channelName,
    email: client.email,
    phone: client.phone,
    youtubeChannelUrl: client.youtubeChannelUrl,
    serviceStartDate: client.serviceStartDate,
    billingCycleStartDay: String(client.billingCycleStartDay),
    paymentDueDays: String(client.paymentDueDays),
    monthlyVideoTarget: String(pkg?.monthlyVideoTarget ?? 20),
    editingRateRupees: String((pkg?.editingRatePaise ?? 30000) / 100),
    channelManagementFeeRupees: String((pkg?.channelManagementFeePaise ?? 150000) / 100),
    advancePaymentPercent: String(pkg?.advancePaymentPercent ?? 50),
    serviceRateOverridesRupees: overrides,
    notes: client.notes,
  };
}

export function EditClientModal({ open, onClose, client, activePackage }: Props) {
  const { state, updateClient } = useDataStore();
  const { pushToast } = useToast();

  const addonServices = state.services.filter((s) => s.category === 'addon' && s.isActive);
  const mgmtSrv = state.services.find((s) => s.code === 'YT_MGMT');

  const [values, setValues] = useState<ClientFormValues | null>(null);
  const [accountStatus, setAccountStatus] = useState<AccountStatus>('active');
  const [errors, setErrors] = useState<ClientValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && client) {
      setValues(toFormValues(client, activePackage));
      setAccountStatus(client.accountStatus);
      setErrors({});
      setSubmitError(null);
    }
  }, [open, client, activePackage]);

  if (!client || !values) return null;

  const parsedOverrides = (): Record<string, number> => {
    const out: Record<string, number> = {};
    for (const [serviceId, val] of Object.entries(values.serviceRateOverridesRupees)) {
      if (val.trim() !== '') {
        try {
          out[serviceId] = rupeesToPaise(val);
        } catch {
          // caught during validation
        }
      }
    }
    return out;
  };

  const pricingChangedHint = (() => {
    try {
      return hasPackagePricingChanged(activePackage, {
        monthlyVideoTarget: Number(values.monthlyVideoTarget) || 0,
        editingRatePaise: rupeesToPaise(values.editingRateRupees || 0),
        channelManagementFeePaise: rupeesToPaise(values.channelManagementFeeRupees || 0),
        advancePaymentPercent: Number(values.advancePaymentPercent) || 0,
        serviceRateOverrides: parsedOverrides(),
      });
    } catch {
      return false;
    }
  })();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validation = validateClientForm(values);
    setErrors(validation);
    setSubmitError(null);
    if (Object.keys(validation).length > 0) return;

    setSaving(true);
    try {
      const { pricingVersioned } = await updateClient(client.id, {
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
        serviceRateOverrides: parsedOverrides(),
        notes: values.notes,
        accountStatus,
      });
      pushToast(
        pricingVersioned
          ? `Updated "${values.channelName}" with a new pricing version (history preserved).`
          : `Saved changes for "${values.channelName}".`,
      );
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to update client.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Edit Client — ${client.channelName}`}
      description="Update profile, billing cycle preferences, status, or monthly package rates."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="edit-client-form" loading={saving}>
            Save Changes
          </Button>
        </>
      }
    >
      <form id="edit-client-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        {submitError && (
          <div
            role="alert"
            className="rounded-[8px] border border-[#dc2626]/40 bg-[var(--status-danger-bg)] px-3 py-2 text-[12.5px] text-[var(--status-danger-text)]"
          >
            {submitError}
          </div>
        )}
        <ClientFormFields
          idPrefix="edit-client"
          values={values}
          errors={errors}
          addonServices={addonServices}
          defaultManagementFeeRupees={String((mgmtSrv?.defaultPricePaise ?? 150000) / 100)}
          onChange={(patch) => setValues((prev) => (prev ? { ...prev, ...patch } : prev))}
          showStatusSelect
          accountStatus={accountStatus}
          onAccountStatusChange={setAccountStatus}
          pricingChangedHint={pricingChangedHint}
        />
      </form>
    </Modal>
  );
}
