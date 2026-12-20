import { useEffect, useState, type FormEvent } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { FieldWrapper, TextArea, TextInput } from '../ui/FormField';
import { DatePicker } from '../ui/DatePicker';
import { useDataStore } from '../../store/dataStore';
import { useToast } from '../ui/Toast';
import { rupeesToPaise } from '../../lib/money';
import {
  resolveBillableEligibility,
  validateVideoForm,
  type VideoFormValues,
} from '../../lib/videoRules';
import type { Video } from '../../types/domain';

export function EditVideoModal({
  open,
  onClose,
  video,
}: {
  open: boolean;
  onClose: () => void;
  video: Video | null;
}) {
  const { state, updateVideo } = useDataStore();
  const { pushToast } = useToast();

  const [values, setValues] = useState<VideoFormValues | null>(null);
  const [editingStartedAt, setEditingStartedAt] = useState('');
  const [editingCompletedAt, setEditingCompletedAt] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && video) {
      setValues({
        title: video.title,
        clientId: video.clientId,
        description: video.description,
        durationMinutes: String(video.durationMinutes),
        receivedDate: video.receivedDate,
        deadline: video.deadline,
        assignedEditor: video.assignedEditor === 'Unassigned' ? '' : video.assignedEditor,
        editingRateRupees: String(video.editingRatePaise / 100),
        internalNotes: video.internalNotes,
        rawFootageUrl: video.rawFootageUrl ?? '',
        referenceUrl: video.referenceUrl ?? '',
        finalVideoUrl: video.finalVideoUrl ?? '',
        youtubeUrl: video.youtubeUrl ?? '',
        scheduledPublishDate: video.scheduledPublishDate ?? '',
        publishedDate: video.publishedDate ?? '',
        billableEligibility: resolveBillableEligibility(video),
        billableReason: video.billableReason ?? '',
        billingNotes: video.billingNotes ?? '',
      });
      setEditingStartedAt(video.editingStartedAt ?? '');
      setEditingCompletedAt(video.editingCompletedAt ?? '');
      setErrors({});
      setSubmitError(null);
    }
  }, [open, video]);

  if (!video || !values) return null;

  const editorOptions = Array.from(
    new Set(
      state.videos
        .map((v) => v.assignedEditor.trim())
        .filter((name) => name && name !== 'Unassigned'),
    ),
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validation = validateVideoForm(values);
    setErrors(validation);
    setSubmitError(null);
    if (Object.keys(validation).length > 0) return;

    setSaving(true);
    try {
      await updateVideo(video.id, {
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
        scheduledPublishDate: values.scheduledPublishDate,
        publishedDate: values.publishedDate,
        editingStartedAt: editingStartedAt || undefined,
        editingCompletedAt: editingCompletedAt || undefined,
        billingNotes: values.billingNotes,
        internalNotes: values.internalNotes,
      });
      pushToast(`Saved updates for "${values.title.trim()}".`);
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save video changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Edit Video — ${video.title}`}
      description="Changes to metadata, links, and editor assignment are recorded in the video audit log."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="edit-video-form" loading={saving}>
            Save Changes
          </Button>
        </>
      }
    >
      <form id="edit-video-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        {submitError && (
          <div role="alert" className="rounded-[8px] border border-[#dc2626]/40 bg-[var(--status-danger-bg)] px-3 py-2 text-[12.5px] text-[var(--status-danger-text)]">
            {submitError}
          </div>
        )}

        <FieldWrapper id="ev-title" label="Video Title" required error={errors.title}>
          <TextInput
            id="ev-title"
            value={values.title}
            onChange={(e) => setValues((p) => (p ? { ...p, title: e.target.value } : p))}
            error={Boolean(errors.title)}
          />
        </FieldWrapper>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <FieldWrapper id="ev-editor" label="Assigned Editor">
            <TextInput
              id="ev-editor"
              list="ev-editor-suggestions"
              placeholder="Type editor name (optional)"
              value={values.assignedEditor}
              onChange={(e) => setValues((p) => (p ? { ...p, assignedEditor: e.target.value } : p))}
            />
            <datalist id="ev-editor-suggestions">
              {editorOptions.map((ed) => (
                <option key={ed} value={ed} />
              ))}
            </datalist>
          </FieldWrapper>
          <FieldWrapper id="ev-duration" label="Duration (min)" error={errors.durationMinutes}>
            <TextInput
              id="ev-duration"
              type="number"
              step="0.1"
              min="0.5"
              value={values.durationMinutes}
              onChange={(e) => setValues((p) => (p ? { ...p, durationMinutes: e.target.value } : p))}
            />
          </FieldWrapper>
          <FieldWrapper id="ev-rate" label="Editing Rate (₹)" error={errors.editingRateRupees}>
            <TextInput
              id="ev-rate"
              type="number"
              min="0"
              disabled={video.billingStatus === 'invoiced'}
              value={values.editingRateRupees}
              onChange={(e) => setValues((p) => (p ? { ...p, editingRateRupees: e.target.value } : p))}
            />
          </FieldWrapper>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <FieldWrapper id="ev-rec" label="Received">
            <DatePicker
              id="ev-rec"
              value={values.receivedDate}
              onChange={(d) => setValues((p) => (p ? { ...p, receivedDate: d } : p))}
            />
          </FieldWrapper>
          <FieldWrapper id="ev-dl" label="Deadline">
            <DatePicker
              id="ev-dl"
              value={values.deadline}
              onChange={(d) => setValues((p) => (p ? { ...p, deadline: d } : p))}
            />
          </FieldWrapper>
          <FieldWrapper id="ev-start" label="Editing Started">
            <DatePicker id="ev-start" value={editingStartedAt} onChange={setEditingStartedAt} />
          </FieldWrapper>
          <FieldWrapper id="ev-comp" label="Edit Completed">
            <DatePicker id="ev-comp" value={editingCompletedAt} onChange={setEditingCompletedAt} />
          </FieldWrapper>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FieldWrapper id="ev-raw" label="Raw Footage URL" error={errors.rawFootageUrl}>
            <TextInput
              id="ev-raw"
              type="url"
              value={values.rawFootageUrl}
              onChange={(e) => setValues((p) => (p ? { ...p, rawFootageUrl: e.target.value } : p))}
              error={Boolean(errors.rawFootageUrl)}
            />
          </FieldWrapper>
          <FieldWrapper id="ev-ref" label="Reference Material URL" error={errors.referenceUrl}>
            <TextInput
              id="ev-ref"
              type="url"
              value={values.referenceUrl}
              onChange={(e) => setValues((p) => (p ? { ...p, referenceUrl: e.target.value } : p))}
              error={Boolean(errors.referenceUrl)}
            />
          </FieldWrapper>
          <FieldWrapper id="ev-final" label="Final Edited Video URL" error={errors.finalVideoUrl}>
            <TextInput
              id="ev-final"
              type="url"
              value={values.finalVideoUrl}
              onChange={(e) => setValues((p) => (p ? { ...p, finalVideoUrl: e.target.value } : p))}
              error={Boolean(errors.finalVideoUrl)}
            />
          </FieldWrapper>
          <FieldWrapper id="ev-yt" label="YouTube Published URL" error={errors.youtubeUrl}>
            <TextInput
              id="ev-yt"
              type="url"
              value={values.youtubeUrl}
              onChange={(e) => setValues((p) => (p ? { ...p, youtubeUrl: e.target.value } : p))}
              error={Boolean(errors.youtubeUrl)}
            />
          </FieldWrapper>
          <FieldWrapper id="ev-sched" label="Scheduled Publish Date">
            <DatePicker
              id="ev-sched"
              value={values.scheduledPublishDate}
              onChange={(d) => setValues((p) => (p ? { ...p, scheduledPublishDate: d } : p))}
            />
          </FieldWrapper>
          <FieldWrapper id="ev-pub" label="Published Date">
            <DatePicker
              id="ev-pub"
              value={values.publishedDate}
              onChange={(d) => setValues((p) => (p ? { ...p, publishedDate: d } : p))}
            />
          </FieldWrapper>
        </div>

        <FieldWrapper id="ev-desc" label="Description">
          <TextArea
            id="ev-desc"
            value={values.description}
            onChange={(e) => setValues((p) => (p ? { ...p, description: e.target.value } : p))}
          />
        </FieldWrapper>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FieldWrapper id="ev-notes" label="Internal Editor Notes">
            <TextInput
              id="ev-notes"
              value={values.internalNotes}
              onChange={(e) => setValues((p) => (p ? { ...p, internalNotes: e.target.value } : p))}
            />
          </FieldWrapper>
          <FieldWrapper id="ev-bnotes" label="Billing Notes">
            <TextInput
              id="ev-bnotes"
              value={values.billingNotes}
              onChange={(e) => setValues((p) => (p ? { ...p, billingNotes: e.target.value } : p))}
            />
          </FieldWrapper>
        </div>
      </form>
    </Modal>
  );
}
