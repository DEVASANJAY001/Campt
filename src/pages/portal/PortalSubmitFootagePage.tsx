import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { addDays, format } from 'date-fns';
import { UploadCloud, CheckCircle2 } from 'lucide-react';
import { useAuthRole } from '../../store/authRoleStore';
import { submitClientFootage, uploadClientFootageFile } from '../../services/clientPortalService';
import { isValidUrlOptional } from '../../lib/clientRules';
import { Button } from '../../components/ui/Button';
import { FieldWrapper, TextArea, TextInput } from '../../components/ui/FormField';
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
  const [file, setFile] = useState<File | null>(null);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!clientId || !firebaseUser) return;
    if (!title.trim()) {
      setError('Enter a video title.');
      return;
    }
    if (!isValidUrlOptional(referenceUrl) || !isValidUrlOptional(cloudLink)) {
      setError('Links must start with https:// or http://.');
      return;
    }
    if (!file && !cloudLink.trim()) {
      setError('Upload a file or provide a cloud-storage footage link (e.g. Google Drive).');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      let footageUrl = cloudLink.trim();
      if (file) {
        setUploadPct(0);
        footageUrl = await uploadClientFootageFile({
          clientId,
          file,
          onProgress: (pct) => setUploadPct(pct),
        });
      }
      const created = await submitClientFootage({
        clientId,
        clientEmail: firebaseUser.email || firebaseUser.uid,
        title,
        description,
        deadline,
        referenceUrl: referenceUrl.trim() || undefined,
        rawFootageUrl: footageUrl,
      });
      pushToast(`Submitted "${created.title}". Our editing team has been notified.`);
      navigate(`/portal/videos/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit footage.');
      setUploadPct(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <p className="text-[13px] text-[var(--text-muted)]">
          Upload raw footage (max 500 MB) or share a Google Drive / Dropbox link. Our team will start editing shortly.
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
            <TextInput id="sub-dl" type="date" required value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </FieldWrapper>
          <FieldWrapper id="sub-ref" label="Reference Video Link (Optional)">
            <TextInput id="sub-ref" type="url" value={referenceUrl} onChange={(e) => setReferenceUrl(e.target.value)} placeholder="https://youtube.com/..." />
          </FieldWrapper>
        </div>

        <FieldWrapper id="sub-cloud" label="Raw Footage Cloud Link (Google Drive / Dropbox)">
          <TextInput id="sub-cloud" type="url" value={cloudLink} onChange={(e) => setCloudLink(e.target.value)} placeholder="https://drive.google.com/..." />
        </FieldWrapper>

        <div className="rounded-[9px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)]/40 p-4 space-y-2">
          <label htmlFor="sub-file" className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-primary)] cursor-pointer">
            <UploadCloud className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            Or upload file directly (video, image, PDF, or ZIP · max 500 MB)
          </label>
          <input
            id="sub-file"
            type="file"
            accept="video/*,image/*,.pdf,.zip"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-[12.5px] text-[var(--text-secondary)] file:mr-3 file:rounded-[6px] file:border-0 file:bg-[var(--bg-surface)] file:px-3 file:py-1.5 file:text-[12.5px] file:font-medium file:text-[var(--text-primary)]"
          />
          {file && (
            <p className="text-[12px] text-[var(--text-muted)]">
              Selected: <strong>{file.name}</strong> ({(file.size / (1024 * 1024)).toFixed(1)} MB)
            </p>
          )}
          {uploadPct !== null && (
            <div className="space-y-1">
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--border-default)]">
                <div className="h-full rounded-full bg-[var(--accent-primary)] transition-all" style={{ width: `${uploadPct}%` }} />
              </div>
              <p className="text-[11.5px] tabular-nums text-[var(--text-muted)]">Uploading... {uploadPct}%</p>
            </div>
          )}
        </div>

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
