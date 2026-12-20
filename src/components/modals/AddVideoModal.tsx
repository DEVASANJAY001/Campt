import { useEffect, useState, type FormEvent } from 'react';
import { addDays, format } from 'date-fns';
import { Save, Trash2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { FieldWrapper, SelectInput, TextArea, TextInput } from '../ui/FormField';
import { useDataStore } from '../../store/dataStore';
import { useToast } from '../ui/Toast';
import { formatINR, rupeesToPaise } from '../../lib/money';
import { formatRelativeTime, todayISO } from '../../lib/dates';
import {
  validateVideoForm,
  type VideoFormValues,
} from '../../lib/videoRules';
import type { BillableEligibility } from '../../types/domain';

const ADD_VIDEO_DRAFT_KEY = 'framebill_add_video_draft_v1';

interface StoredVideoDraft {
  values: VideoFormValues;
  savedAt: string;
}

function readVideoDraft(): StoredVideoDraft | null {
  try {
    const raw = window.localStorage.getItem(ADD_VIDEO_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredVideoDraft;
    if (!parsed || typeof parsed !== 'object' || !parsed.values || typeof parsed.savedAt !== 'string') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeVideoDraft(values: VideoFormValues): StoredVideoDraft | null {
  const payload: StoredVideoDraft = { values, savedAt: new Date().toISOString() };
  try {
    window.localStorage.setItem(ADD_VIDEO_DRAFT_KEY, JSON.stringify(payload));
    return payload;
  } catch {
    return null;
  }
}

function clearVideoDraft() {
  try {
    window.localStorage.removeItem(ADD_VIDEO_DRAFT_KEY);
  } catch {
    // ignore storage errors
  }
}

function hasDraftContent(v: VideoFormValues): boolean {
  return Boolean(
    v.title.trim() ||
      v.description.trim() ||
      v.assignedEditor.trim() ||
      v.internalNotes.trim() ||
      v.rawFootageUrl.trim() ||
      v.referenceUrl.trim() ||
      v.finalVideoUrl.trim() ||
      v.youtubeUrl.trim() ||
      v.scheduledPublishDate ||
      v.publishedDate ||
      v.billableReason.trim() ||
      v.billingNotes.trim(),
  );
}

interface Props {
  open: boolean;
  onClose: () => void;
  defaultClientId?: string;
  onCreated?: (videoId: string) => void;
}

export function AddVideoModal({ open, onClose, defaultClientId, onCreated }: Props) {
  const { state, addVideo } = useDataStore();
  const { pushToast } = useToast();

  // Only active/paused clients can receive new videos (archived clients excluded)
  const assignableClients = state.clients.filter((c) => c.accountStatus !== 'archived');
  const editingSrv = state.services.find((s) => s.code === 'VIDEO_EDIT');
  const defaultCatalogRatePaise = editingSrv?.defaultPricePaise ?? 30000;

  const getClientRateRupees = (cid: string) => {
    const pkg = state.clientPackages.find((p) => p.clientId === cid && p.isActive);
    return String((pkg?.editingRatePaise ?? defaultCatalogRatePaise) / 100);
  };

  const makeInitial = (cid: string): VideoFormValues => ({
    title: '',
    clientId: cid,
    description: '',
    durationMinutes: '7.5',
    receivedDate: todayISO(),
    deadline: format(addDays(new Date(), 3), 'yyyy-MM-dd'),
    assignedEditor: '',
    editingRateRupees: getClientRateRupees(cid),
    internalNotes: '',
    rawFootageUrl: '',
    referenceUrl: '',
    finalVideoUrl: '',
    youtubeUrl: '',
    scheduledPublishDate: '',
    publishedDate: '',
    billableEligibility: 'not_reviewed',
    billableReason: '',
    billingNotes: '',
  });

  const [values, setValues] = useState<VideoFormValues>(() =>
    makeInitial(defaultClientId || assignableClients[0]?.id || ''),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [restoredFromDraft, setRestoredFromDraft] = useState(false);

  useEffect(() => {
    if (open) {
      const targetId =
        defaultClientId && assignableClients.some((c) => c.id === defaultClientId)
          ? defaultClientId
          : assignableClients[0]?.id || '';
      const stored = readVideoDraft();
      if (stored && hasDraftContent(stored.values)) {
        const draftClientValid = assignableClients.some((c) => c.id === stored.values.clientId);
        const resolvedClientId = draftClientValid ? stored.values.clientId : targetId;
        setValues({
          ...makeInitial(resolvedClientId),
          ...stored.values,
          clientId: resolvedClientId,
        });
        setDraftSavedAt(stored.savedAt);
        setRestoredFromDraft(true);
      } else {
        setValues(makeInitial(targetId));
        setDraftSavedAt(null);
        setRestoredFromDraft(false);
      }
      setErrors({});
      setSubmitError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultClientId]);

  // Auto-save meaningful edits to browser localStorage
  useEffect(() => {
    if (!open || !hasDraftContent(values)) return;
    const timer = window.setTimeout(() => {
      const saved = writeVideoDraft(values);
      if (saved) setDraftSavedAt(saved.savedAt);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [open, values]);

  const handleSaveDraft = () => {
    const saved = writeVideoDraft(values);
    if (saved) {
      setDraftSavedAt(saved.savedAt);
      pushToast('Draft saved in this browser.');
    } else {
      pushToast('Could not save draft in browser storage.', 'error');
    }
  };

  const handleDiscardDraft = () => {
    clearVideoDraft();
    const targetId =
      defaultClientId && assignableClients.some((c) => c.id === defaultClientId)
        ? defaultClientId
        : assignableClients[0]?.id || '';
    setValues(makeInitial(targetId));
    setDraftSavedAt(null);
    setRestoredFromDraft(false);
    setErrors({});
    setSubmitError(null);
    pushToast('Saved draft discarded.');
  };

  const activePkg = state.clientPackages.find((p) => p.clientId === values.clientId && p.isActive);

  const handleClientChange = (nextClientId: string) => {
    setValues((prev) => ({
      ...prev,
      clientId: nextClientId,
      editingRateRupees: getClientRateRupees(nextClientId),
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validation = validateVideoForm(values);
    setErrors(validation);
    setSubmitError(null);
    if (Object.keys(validation).length > 0) return;

    setSaving(true);
    try {
      const video = await addVideo({
        clientId: values.clientId,
        title: values.title,
        description: values.description,
        durationMinutes: Number(values.durationMinutes) || 7,
        receivedDate: values.receivedDate,
        deadline: values.deadline,
        assignedEditor: values.assignedEditor,
        editingRatePaise: rupeesToPaise(values.editingRateRupees),
        rawFootageUrl: values.rawFootageUrl,
        referenceUrl: values.referenceUrl,
        finalVideoUrl: values.finalVideoUrl,
        youtubeUrl: values.youtubeUrl,
        scheduledPublishDate: values.scheduledPublishDate || undefined,
        publishedDate: values.publishedDate || undefined,
        billableEligibility: values.billableEligibility,
        billableReason: values.billableReason,
        billingNotes: values.billingNotes,
        internalNotes: values.internalNotes,
      });
      clearVideoDraft();
      setDraftSavedAt(null);
      setRestoredFromDraft(false);
      pushToast(`Video "${video.title}" added.`);
      onCreated?.(video.id);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save video.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add Video"
      description="Log a video tied to an active client. Production status starts at Received; billing eligibility defaults to Not Reviewed."
      size="lg"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button variant="secondary" type="button" onClick={handleSaveDraft} disabled={saving}>
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              Save Draft
            </Button>
            {draftSavedAt && (
              <span className="text-[11.5px] text-[var(--text-muted)] hidden sm:inline">
                Saved {formatRelativeTime(draftSavedAt)}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="add-video-form"
              loading={saving}
              disabled={assignableClients.length === 0}
            >
              Add Video
            </Button>
          </div>
        </div>
      }
    >
      <form id="add-video-form" onSubmit={handleSubmit} noValidate className="space-y-5">
        {(restoredFromDraft || draftSavedAt) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/60 px-3 py-2 text-[12px] text-[var(--text-secondary)]">
            <span>
              {restoredFromDraft ? 'Restored draft from this browser' : 'Draft auto-saved in this browser'}
              {draftSavedAt ? ` · ${formatRelativeTime(draftSavedAt)}` : ''}. Closing keeps your draft.
            </span>
            <button
              type="button"
              onClick={handleDiscardDraft}
              className="inline-flex items-center gap-1 font-medium text-[#dc2626] dark:text-[#fca5a5] hover:underline"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Discard Draft
            </button>
          </div>
        )}
        {submitError && (
          <div role="alert" className="rounded-[8px] border border-[#dc2626]/40 bg-[var(--status-danger-bg)] px-3 py-2 text-[12.5px] text-[var(--status-danger-text)]">
            {submitError}
          </div>
        )}

        {/* Basic Information */}
        <fieldset className="space-y-3">
          <legend className="text-[12px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Basic Information
          </legend>
          <FieldWrapper id="vid-title" label="Video Title" required error={errors.title}>
            <TextInput
              id="vid-title"
              value={values.title}
              onChange={(e) => setValues((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Top 5 AI Tools for Creators in 2026"
              error={Boolean(errors.title)}
            />
          </FieldWrapper>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FieldWrapper
              id="vid-client"
              label="Client"
              required
              error={errors.clientId}
              helper={
                activePkg
                  ? `Client package rate: ${formatINR(activePkg.editingRatePaise, { compact: true })}/video`
                  : 'Archived clients are excluded.'
              }
            >
              <SelectInput
                id="vid-client"
                value={values.clientId}
                onChange={(e) => handleClientChange(e.target.value)}
                error={Boolean(errors.clientId)}
              >
                {assignableClients.length === 0 && <option value="">No active clients available</option>}
                {assignableClients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.channelName} ({c.name})
                  </option>
                ))}
              </SelectInput>
            </FieldWrapper>
            <FieldWrapper id="vid-duration" label="Duration (minutes)" required error={errors.durationMinutes}>
              <TextInput
                id="vid-duration"
                type="number"
                step="0.1"
                min="0.5"
                value={values.durationMinutes}
                onChange={(e) => setValues((p) => ({ ...p, durationMinutes: e.target.value }))}
                error={Boolean(errors.durationMinutes)}
              />
            </FieldWrapper>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FieldWrapper id="vid-received" label="Received Date" required error={errors.receivedDate}>
              <TextInput
                id="vid-received"
                type="date"
                value={values.receivedDate}
                onChange={(e) => setValues((p) => ({ ...p, receivedDate: e.target.value }))}
              />
            </FieldWrapper>
            <FieldWrapper id="vid-deadline" label="Editing Deadline" required error={errors.deadline}>
              <TextInput
                id="vid-deadline"
                type="date"
                value={values.deadline}
                onChange={(e) => setValues((p) => ({ ...p, deadline: e.target.value }))}
                error={Boolean(errors.deadline)}
              />
            </FieldWrapper>
          </div>
          <FieldWrapper id="vid-desc" label="Description / Edit Brief">
            <TextArea
              id="vid-desc"
              value={values.description}
              onChange={(e) => setValues((p) => ({ ...p, description: e.target.value }))}
              placeholder="Cuts, subtitles, B-roll cues, music tone..."
            />
          </FieldWrapper>
        </fieldset>

        {/* Editing Information */}
        <fieldset className="space-y-3 border-t border-[var(--border-default)] pt-4">
          <legend className="text-[12px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Editing &amp; Billing
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FieldWrapper id="vid-editor" label="Assigned Editor">
              <TextInput
                id="vid-editor"
                list="vid-editor-suggestions"
                placeholder="Type editor name (optional)"
                value={values.assignedEditor}
                onChange={(e) => setValues((p) => ({ ...p, assignedEditor: e.target.value }))}
              />
              <datalist id="vid-editor-suggestions">
                {Array.from(
                  new Set(
                    state.videos
                      .map((v) => v.assignedEditor.trim())
                      .filter((name) => name && name !== 'Unassigned'),
                  ),
                ).map((ed) => (
                  <option key={ed} value={ed} />
                ))}
              </datalist>
            </FieldWrapper>
            <FieldWrapper id="vid-rate" label="Editing Rate (₹)" required error={errors.editingRateRupees}>
              <TextInput
                id="vid-rate"
                type="number"
                min="0"
                step="1"
                value={values.editingRateRupees}
                onChange={(e) => setValues((p) => ({ ...p, editingRateRupees: e.target.value }))}
                error={Boolean(errors.editingRateRupees)}
              />
            </FieldWrapper>
            <FieldWrapper id="vid-elig" label="Billable Eligibility">
              <SelectInput
                id="vid-elig"
                value={values.billableEligibility}
                onChange={(e) =>
                  setValues((p) => ({ ...p, billableEligibility: e.target.value as BillableEligibility }))
                }
              >
                <option value="not_reviewed">Not Reviewed (Default)</option>
                <option value="billable">Billable</option>
                <option value="non_billable">Non-Billable</option>
                <option value="on_hold">On Hold</option>
              </SelectInput>
            </FieldWrapper>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FieldWrapper id="vid-bill-reason" label="Billing Reason / Notes">
              <TextInput
                id="vid-bill-reason"
                value={values.billableReason}
                onChange={(e) => setValues((p) => ({ ...p, billableReason: e.target.value }))}
                placeholder="e.g. Standard monthly package video"
              />
            </FieldWrapper>
            <FieldWrapper id="vid-notes" label="Internal Studio Notes">
              <TextInput
                id="vid-notes"
                value={values.internalNotes}
                onChange={(e) => setValues((p) => ({ ...p, internalNotes: e.target.value }))}
                placeholder="Internal note for editors"
              />
            </FieldWrapper>
          </div>
        </fieldset>

        {/* Video Links & Publishing */}
        <fieldset className="space-y-3 border-t border-[var(--border-default)] pt-4">
          <legend className="text-[12px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Links &amp; Publishing
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FieldWrapper id="vid-raw" label="Raw Footage URL" error={errors.rawFootageUrl}>
              <TextInput
                id="vid-raw"
                type="url"
                value={values.rawFootageUrl}
                onChange={(e) => setValues((p) => ({ ...p, rawFootageUrl: e.target.value }))}
                placeholder="https://drive.google.com/..."
                error={Boolean(errors.rawFootageUrl)}
              />
            </FieldWrapper>
            <FieldWrapper id="vid-ref" label="Reference Material URL" error={errors.referenceUrl}>
              <TextInput
                id="vid-ref"
                type="url"
                value={values.referenceUrl}
                onChange={(e) => setValues((p) => ({ ...p, referenceUrl: e.target.value }))}
                placeholder="https://..."
                error={Boolean(errors.referenceUrl)}
              />
            </FieldWrapper>
            <FieldWrapper id="vid-final" label="Final Edited Video URL" error={errors.finalVideoUrl}>
              <TextInput
                id="vid-final"
                type="url"
                value={values.finalVideoUrl}
                onChange={(e) => setValues((p) => ({ ...p, finalVideoUrl: e.target.value }))}
                placeholder="https://drive.google.com/..."
                error={Boolean(errors.finalVideoUrl)}
              />
            </FieldWrapper>
            <FieldWrapper id="vid-yt" label="YouTube Published URL" error={errors.youtubeUrl}>
              <TextInput
                id="vid-yt"
                type="url"
                value={values.youtubeUrl}
                onChange={(e) => setValues((p) => ({ ...p, youtubeUrl: e.target.value }))}
                placeholder="https://youtube.com/watch?v=..."
                error={Boolean(errors.youtubeUrl)}
              />
            </FieldWrapper>
            <FieldWrapper id="vid-sched" label="Scheduled Publish Date">
              <TextInput
                id="vid-sched"
                type="date"
                value={values.scheduledPublishDate}
                onChange={(e) => setValues((p) => ({ ...p, scheduledPublishDate: e.target.value }))}
              />
            </FieldWrapper>
            <FieldWrapper id="vid-pub" label="Published Date">
              <TextInput
                id="vid-pub"
                type="date"
                value={values.publishedDate}
                onChange={(e) => setValues((p) => ({ ...p, publishedDate: e.target.value }))}
              />
            </FieldWrapper>
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
