import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { addDays, format } from 'date-fns';
import { CheckCircle2, Link2 } from 'lucide-react';
import { useAuthRole } from '../../store/authRoleStore';
import { submitClientFootage } from '../../services/clientPortalService';
import { isValidUrlOptional } from '../../lib/clientRules';
import { Button } from '../../components/ui/Button';
import { FieldWrapper, TextArea, TextInput } from '../../components/ui/FormField';
import { DatePicker } from '../../components/ui/DatePicker';
import { useToast } from '../../components/ui/Toast';

export function PortalSubmitFootagePage() {
  const { clientId, firebaseUser } = useAuthRole();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState(format(addDays(new Date(), 4), 'yyyy-MM-dd'));
  const [referenceUrl, setReferenceUrl] = useState('');
  const [cloudLink, setCloudLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!clientId || !firebaseUser) return;
    if (!title.trim()) {
      setError('Enter a video title.');
      return;
    }
    if (!cloudLink.trim()) {
      setError('Paste a Google Drive, Dropbox, OneDrive, or WeTransfer link for your raw footage.');
      return;
    }
    if (!isValidUrlOptional(referenceUrl) || !isValidUrlOptional(cloudLink)) {
      setError('Links must start with https:// or http://.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const created = await submitClientFootage({
        clientId,
        clientEmail: firebaseUser.email || firebaseUser.uid,
        title,
        description,
        deadline,
        referenceUrl: referenceUrl.trim() || undefined,
        rawFootageUrl: cloudLink.trim(),
      });
      pushToast(`Submitted "${created.title}". Our editing team has been notified.`);
      navigate(`/portal/videos/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit footage.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <p className="text-[13px] text-[var(--text-muted)]">
          Upload your raw footage to Google Drive, Dropbox, OneDrive, or WeTransfer and paste the shareable link below. Make sure link access is set to &ldquo;Anyone with the link can view&rdquo;.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="card-surface p-5 sm:p-6 space-y-4">
        {error && (
          <div role="alert" className="rounded-[8px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-[12.5px] text-[var(--status-danger-text)]">
            {error}
          </div>
        )}

        <FieldWrapper id="sub-title" label="Video Title" required>
          <TextInput id="sub-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Budget Smartphone Comparison 2026" />
        </FieldWrapper>

        <FieldWrapper id="sub-desc" label="Instructions / Notes for Editor">
          <TextArea id="sub-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Music vibe, subtitle language, timestamps to cut..." />
        </FieldWrapper>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FieldWrapper id="sub-dl" label="Expected Deadline" required>
            <DatePicker id="sub-dl" required value={deadline} onChange={setDeadline} />
          </FieldWrapper>
          <FieldWrapper id="sub-ref" label="Reference Video Link (Optional)">
            <TextInput id="sub-ref" type="url" value={referenceUrl} onChange={(e) => setReferenceUrl(e.target.value)} placeholder="https://youtube.com/..." />
          </FieldWrapper>
        </div>

        <FieldWrapper
          id="sub-cloud"
          label="Raw Footage Cloud Link"
          required
          helper="Google Drive, Dropbox, OneDrive, or WeTransfer share link."
        >
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
            <TextInput
              id="sub-cloud"
              type="url"
              required
              value={cloudLink}
              onChange={(e) => setCloudLink(e.target.value)}
              placeholder="https://drive.google.com/..."
            />
          </div>
        </FieldWrapper>

        <div className="flex justify-end">
          <Button type="submit" variant="primary" loading={busy}>
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Submit Footage
          </Button>
        </div>
      </form>
    </div>
  );
}
