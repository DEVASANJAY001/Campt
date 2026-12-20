import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { FieldWrapper, SelectInput, TextArea } from '../ui/FormField';
import { Badge } from '../ui/Badge';
import { useDataStore } from '../../store/dataStore';
import { useToast } from '../ui/Toast';
import { resolveBillableEligibility } from '../../lib/videoRules';
import { BILLABLE_ELIGIBILITY_META, type BillableEligibility, type Video } from '../../types/domain';

export function EligibilityDialog({
  open,
  onClose,
  video,
}: {
  open: boolean;
  onClose: () => void;
  video: Video | null;
}) {
  const { updateBillableEligibility } = useDataStore();
  const { pushToast } = useToast();

  const [nextElig, setNextElig] = useState<BillableEligibility>('billable');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && video) {
      setNextElig(resolveBillableEligibility(video));
      setReason('');
      setError(null);
    }
  }, [open, video]);

  if (!video) return null;

  const currentElig = resolveBillableEligibility(video);
  const isInvoiced = video.billingStatus === 'invoiced' || Boolean(video.invoicedInvoiceId);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('A clear reason is required for every billing eligibility decision or override.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateBillableEligibility(video.id, nextElig, reason, {
        isOverride: currentElig !== 'not_reviewed' || isInvoiced,
      });
      pushToast(
        `Eligibility updated to ${BILLABLE_ELIGIBILITY_META[nextElig].label} and recorded in audit log.`,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update billing eligibility.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Confirm Billable Eligibility"
      description="Production status never auto-bills a video. Every change requires confirmation, a reason, and is logged immutably."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="eligibility-form" loading={saving}>
            Confirm Decision
          </Button>
        </>
      }
    >
      <form id="eligibility-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center justify-between rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/50 px-3.5 py-2.5 text-[13px]">
          <span className="truncate font-medium text-[var(--text-primary)]">{video.title}</span>
          <Badge tone={BILLABLE_ELIGIBILITY_META[currentElig].tone}>
            Current: {BILLABLE_ELIGIBILITY_META[currentElig].label}
          </Badge>
        </div>

        {isInvoiced && (
          <div className="flex items-start gap-2.5 rounded-[8px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] p-3 text-[12.5px] text-[var(--status-danger-text)]">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              This video is already invoiced (<strong>{video.invoicedInvoiceId ?? 'locked'}</strong>). Duplicate billing is blocked, and changing eligibility here will <strong>not</strong> alter the issued invoice — record an adjustment or credit note instead.
            </p>
          </div>
        )}

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-[8px] border border-[#dc2626]/40 bg-[var(--status-danger-bg)] px-3 py-2 text-[12.5px] text-[var(--status-danger-text)]">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            {error}
          </div>
        )}

        <FieldWrapper id="elig-select" label="New Billable Eligibility" required>
          <SelectInput
            id="elig-select"
            value={nextElig}
            onChange={(e) => setNextElig(e.target.value as BillableEligibility)}
          >
            <option value="not_reviewed">Not Reviewed</option>
            <option value="billable">Billable (Eligible for monthly invoice)</option>
            <option value="non_billable">Non-Billable (Waived / complimentary / test)</option>
            <option value="on_hold">On Hold (Pending dispute or review)</option>
          </SelectInput>
        </FieldWrapper>

        <FieldWrapper
          id="elig-reason"
          label="Reason / Override Justification"
          required
          helper="Stored permanently with admin identity and timestamp in videoActivityLogs."
        >
          <TextArea
            id="elig-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Client approved final cut; confirmed within monthly editing cycle."
          />
        </FieldWrapper>
      </form>
    </Modal>
  );
}
