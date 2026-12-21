import { useState } from 'react';
import { ChevronDown, ChevronUp, Info } from 'lucide-react';
import { FieldWrapper, SelectInput, TextArea, TextInput } from '../ui/FormField';
import { DatePicker } from '../ui/DatePicker';
import { formatINR, rupeesToPaise } from '../../lib/money';
import type { ClientFormValues, ClientValidationErrors } from '../../lib/clientRules';
import type { AccountStatus, ServiceItem } from '../../types/domain';

export function ClientFormFields({
  idPrefix,
  values,
  errors,
  addonServices,
  onChange,
  showStatusSelect = false,
  accountStatus,
  onAccountStatusChange,
  pricingChangedHint = false,
  defaultManagementFeeRupees = '1500',
}: {
  idPrefix: string;
  values: ClientFormValues;
  errors: ClientValidationErrors;
  addonServices: ServiceItem[];
  onChange: (patch: Partial<ClientFormValues>) => void;
  showStatusSelect?: boolean;
  accountStatus?: AccountStatus;
  onAccountStatusChange?: (status: AccountStatus) => void;
  pricingChangedHint?: boolean;
  defaultManagementFeeRupees?: string;
}) {
  const [addonsOpen, setAddonsOpen] = useState(
    Object.values(values.serviceRateOverridesRupees).some((v) => v.trim() !== ''),
  );
  const [savedMgmtFee, setSavedMgmtFee] = useState(() =>
    (Number(values.channelManagementFeeRupees) || 0) > 0
      ? values.channelManagementFeeRupees
      : defaultManagementFeeRupees,
  );
  const includeManagement = (Number(values.channelManagementFeeRupees) || 0) > 0;

  const estimatedTotalPaise = (() => {
    try {
      const target = Math.max(0, Number(values.monthlyVideoTarget) || 0);
      const edit = rupeesToPaise(values.editingRateRupees || 0);
      const mgmt = rupeesToPaise(values.channelManagementFeeRupees || 0);
      return target * edit + mgmt;
    } catch {
      return 0;
    }
  })();

  const setOverride = (serviceId: string, val: string) => {
    onChange({
      serviceRateOverridesRupees: {
        ...values.serviceRateOverridesRupees,
        [serviceId]: val,
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FieldWrapper id={`${idPrefix}-name`} label="Client Name" required error={errors.name}>
          <TextInput
            id={`${idPrefix}-name`}
            value={values.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="e.g. Rohan Kulkarni"
            aria-describedby={errors.name ? `${idPrefix}-name-error` : undefined}
            error={Boolean(errors.name)}
          />
        </FieldWrapper>
        <FieldWrapper id={`${idPrefix}-channel`} label="Company / YouTube Channel Name" required error={errors.channelName}>
          <TextInput
            id={`${idPrefix}-channel`}
            value={values.channelName}
            onChange={(e) => onChange({ channelName: e.target.value })}
            placeholder="e.g. TechTadka Hindi"
            aria-describedby={errors.channelName ? `${idPrefix}-channel-error` : undefined}
            error={Boolean(errors.channelName)}
          />
        </FieldWrapper>
        <FieldWrapper id={`${idPrefix}-email`} label="Email Address" required error={errors.email}>
          <TextInput
            id={`${idPrefix}-email`}
            type="email"
            value={values.email}
            onChange={(e) => onChange({ email: e.target.value })}
            placeholder="creator@channel.in"
            aria-describedby={errors.email ? `${idPrefix}-email-error` : undefined}
            error={Boolean(errors.email)}
          />
        </FieldWrapper>
        <FieldWrapper id={`${idPrefix}-phone`} label="Phone Number" required error={errors.phone}>
          <TextInput
            id={`${idPrefix}-phone`}
            type="tel"
            value={values.phone}
            onChange={(e) => onChange({ phone: e.target.value })}
            placeholder="+91 98765 43210"
            aria-describedby={errors.phone ? `${idPrefix}-phone-error` : undefined}
            error={Boolean(errors.phone)}
          />
        </FieldWrapper>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <FieldWrapper
          id={`${idPrefix}-yt`}
          label="YouTube Channel URL"
          error={errors.youtubeChannelUrl}
          className={showStatusSelect ? 'sm:col-span-2' : 'sm:col-span-3'}
        >
          <TextInput
            id={`${idPrefix}-yt`}
            type="url"
            value={values.youtubeChannelUrl}
            onChange={(e) => onChange({ youtubeChannelUrl: e.target.value })}
            placeholder="https://youtube.com/@channel"
            aria-describedby={errors.youtubeChannelUrl ? `${idPrefix}-yt-error` : undefined}
            error={Boolean(errors.youtubeChannelUrl)}
          />
        </FieldWrapper>

        {showStatusSelect && accountStatus && onAccountStatusChange && (
          <FieldWrapper id={`${idPrefix}-status`} label="Account Status">
            <SelectInput
              id={`${idPrefix}-status`}
              value={accountStatus}
              onChange={(e) => onAccountStatusChange(e.target.value as AccountStatus)}
            >
              <option value="active">Active</option>
              <option value="paused">Inactive / Paused</option>
              <option value="archived">Archived</option>
            </SelectInput>
          </FieldWrapper>
        )}
      </div>

      {/* Configurable Monthly Package */}
      <div className="rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/50 p-3.5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[12.5px] font-semibold text-[var(--text-primary)]">
              Configurable Monthly Package
            </p>
            <p className="text-[11.5px] text-[var(--text-muted)]">
              Stored per client in <code className="text-[11px]">clientPackages</code> — never hardcoded
            </p>
          </div>
          <span className="text-[13px] font-semibold text-[var(--accent-soft-text)] tabular-nums">
            Est. {formatINR(estimatedTotalPaise)}/mo
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <FieldWrapper id={`${idPrefix}-target`} label="Videos / Mo" required error={errors.monthlyVideoTarget}>
            <TextInput
              id={`${idPrefix}-target`}
              type="number"
              min={1}
              max={200}
              value={values.monthlyVideoTarget}
              onChange={(e) => onChange({ monthlyVideoTarget: e.target.value })}
              error={Boolean(errors.monthlyVideoTarget)}
            />
          </FieldWrapper>
          <FieldWrapper id={`${idPrefix}-rate`} label="Edit Rate (₹)" required error={errors.editingRateRupees}>
            <TextInput
              id={`${idPrefix}-rate`}
              type="number"
              min={0}
              step="1"
              value={values.editingRateRupees}
              onChange={(e) => onChange({ editingRateRupees: e.target.value })}
              error={Boolean(errors.editingRateRupees)}
            />
          </FieldWrapper>
          <FieldWrapper
            id={`${idPrefix}-mgmt`}
            label="Mgmt Fee (₹)"
            required={includeManagement}
            error={errors.channelManagementFeeRupees}
          >
            <TextInput
              id={`${idPrefix}-mgmt`}
              type="number"
              min={0}
              step="1"
              disabled={!includeManagement}
              value={includeManagement ? values.channelManagementFeeRupees : '0'}
              onChange={(e) => {
                setSavedMgmtFee(e.target.value);
                onChange({ channelManagementFeeRupees: e.target.value });
              }}
              error={Boolean(errors.channelManagementFeeRupees)}
            />
          </FieldWrapper>
          <FieldWrapper id={`${idPrefix}-adv`} label="Advance (%)" required error={errors.advancePaymentPercent}>
            <TextInput
              id={`${idPrefix}-adv`}
              type="number"
              min={0}
              max={100}
              value={values.advancePaymentPercent}
              onChange={(e) => onChange({ advancePaymentPercent: e.target.value })}
              error={Boolean(errors.advancePaymentPercent)}
            />
          </FieldWrapper>
        </div>

        {/* Add / Remove Channel Management toggle */}
        <label className="flex items-center justify-between gap-3 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2.5 text-[12.5px] cursor-pointer">
          <div>
            <span className="font-medium text-[var(--text-primary)]">Include YouTube Channel Management</span>
            <p className="text-[11.5px] text-[var(--text-muted)]">
              {includeManagement
                ? 'Uploads, scheduling, titles, tags, playlists & Studio monitoring included.'
                : 'Editing-only plan — Channel Management fee is ₹0 and omitted from invoices.'}
            </p>
          </div>
          <input
            type="checkbox"
            checked={includeManagement}
            onChange={(e) => {
              if (e.target.checked) {
                const restore = Number(savedMgmtFee) > 0 ? savedMgmtFee : defaultManagementFeeRupees;
                onChange({ channelManagementFeeRupees: restore });
              } else {
                if ((Number(values.channelManagementFeeRupees) || 0) > 0) {
                  setSavedMgmtFee(values.channelManagementFeeRupees);
                }
                onChange({ channelManagementFeeRupees: '0' });
              }
            }}
            className="h-4 w-4 shrink-0 rounded accent-[var(--accent-primary)]"
          />
        </label>

        {pricingChangedHint && (
          <div className="flex items-start gap-2 rounded-[7px] border border-[var(--accent-primary)]/30 bg-[var(--accent-soft)] px-3 py-2 text-[12px] text-[var(--accent-soft-text)]">
            <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Pricing change detected. Saving will archive the previous package version and create a new active version so historical rates remain intact.
            </span>
          </div>
        )}

        {/* Collapsible Additional Service Rate Overrides */}
        {addonServices.length > 0 && (
          <div className="border-t border-[var(--border-default)] pt-2.5">
            <button
              type="button"
              onClick={() => setAddonsOpen((v) => !v)}
              aria-expanded={addonsOpen}
              className="flex w-full items-center justify-between text-left text-[12.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <span>Additional Service Rate Overrides (Optional)</span>
              {addonsOpen ? (
                <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
              )}
            </button>
            {addonsOpen && (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {addonServices.map((srv) => {
                  const errKey = `override_${srv.id}`;
                  const defaultLabel =
                    srv.pricingMode === 'custom'
                      ? 'Default: Custom'
                      : srv.pricingMode === 'starting_at'
                        ? `Default: From ${formatINR(srv.defaultPricePaise, { compact: true })}`
                        : `Default: ${formatINR(srv.defaultPricePaise, { compact: true })}/${srv.unitLabel}`;
                  return (
                    <FieldWrapper
                      key={srv.id}
                      id={`${idPrefix}-ov-${srv.id}`}
                      label={`${srv.name} (₹)`}
                      helper={defaultLabel}
                      error={errors[errKey]}
                    >
                      <TextInput
                        id={`${idPrefix}-ov-${srv.id}`}
                        type="number"
                        min={0}
                        value={values.serviceRateOverridesRupees[srv.id] ?? ''}
                        onChange={(e) => setOverride(srv.id, e.target.value)}
                        placeholder="Use catalog default"
                        error={Boolean(errors[errKey])}
                      />
                    </FieldWrapper>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Billing Cycle & Terms */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <FieldWrapper id={`${idPrefix}-start`} label="Start Date" required error={errors.serviceStartDate}>
          <DatePicker
            id={`${idPrefix}-start`}
            required
            value={values.serviceStartDate}
            onChange={(d) => onChange({ serviceStartDate: d })}
            error={Boolean(errors.serviceStartDate)}
          />
        </FieldWrapper>
        <FieldWrapper
          id={`${idPrefix}-cycle`}
          label="Billing Cycle Day (1–28)"
          required
          error={errors.billingCycleStartDay}
        >
          <TextInput
            id={`${idPrefix}-cycle`}
            type="number"
            min={1}
            max={28}
            value={values.billingCycleStartDay}
            onChange={(e) => onChange({ billingCycleStartDay: e.target.value })}
            error={Boolean(errors.billingCycleStartDay)}
          />
        </FieldWrapper>
        <FieldWrapper
          id={`${idPrefix}-due`}
          label="Payment Due (days)"
          required
          error={errors.paymentDueDays}
        >
          <TextInput
            id={`${idPrefix}-due`}
            type="number"
            min={1}
            max={90}
            value={values.paymentDueDays}
            onChange={(e) => onChange({ paymentDueDays: e.target.value })}
            error={Boolean(errors.paymentDueDays)}
          />
        </FieldWrapper>
      </div>

      <FieldWrapper id={`${idPrefix}-notes`} label="Notes">
        <TextArea
          id={`${idPrefix}-notes`}
          value={values.notes}
          onChange={(e) => onChange({ notes: e.target.value })}
          placeholder="Preferred upload schedule, subtitle language, style guide, payment preferences..."
        />
      </FieldWrapper>
    </div>
  );
}
