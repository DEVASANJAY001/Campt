import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { addDays, format } from 'date-fns';
import { CheckCircle2, Link2 } from 'lucide-react';
import { VectorUploadTape } from '../../components/brand/StudioIcons';
import { useAuthRole } from '../../store/authRoleStore';
import { submitClientFootage } from '../../services/clientPortalService';
import { isValidUrlOptional } from '../../lib/clientRules';
import { Button } from '../../components/ui/Button';
import { FieldWrapper, TextArea, TextInput } from '../../components/ui/FormField';
import { DatePicker } from '../../components/ui/DatePicker';
import { useToast } from '../../components/ui/Toast';

const QUICK_TIPS = [
  'Set Drive link to Anyone with link',
  'Add music/subtitle notes',
  'Attach a reference cut if helpful',
];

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
    <div className="max-w-5xl space-y-5">
      <h2 className="font-display text-[20px] sm:text-[22px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
        Send raw footage to your editing desk
      </h2>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5 items-start">
        <form onSubmit={handleSubmit} className="card-surface p-5 sm:p-6 space-y-4">
          {error && (
            <div role="alert" className="rounded-[9px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-[12.5px] text-[var(--status-danger-text)]">
              {error}
            </div>
          )}

          <FieldWrapper id="sub-title" label="Video Title" required>
            <TextInput
              id="sub-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Budget Smartphone Comparison 2026"
            />
          </FieldWrapper>

          <FieldWrapper id="sub-desc" label="Instructions / Notes for Editor">
            <TextArea
              id="sub-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Music vibe, subtitle language, timestamps to cut or emphasize..."
            />
          </FieldWrapper>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FieldWrapper id="sub-dl" label="Expected Deadline" required>
              <DatePicker id="sub-dl" required value={deadline} onChange={setDeadline} />
            </FieldWrapper>
            <FieldWrapper id="sub-ref" label="Reference Video Link (Optional)">
              <TextInput
                id="sub-ref"
                type="url"
                value={referenceUrl}
                onChange={(e) => setReferenceUrl(e.target.value)}
                placeholder="https://youtube.com/..."
              />
            </FieldWrapper>
          </div>

          <FieldWrapper
            id="sub-cloud"
            label="Raw Footage Cloud Link"
            required
            helper="Google Drive, Dropbox, OneDrive, or WeTransfer share link."
          >
            <div className="flex items-center gap-2">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-warm-tint)] text-[var(--accent-primary)]">
                <Link2 className="h-4 w-4" aria-hidden="true" />
              </span>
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

          <div className="pt-2 flex justify-end">
            <Button type="submit" variant="primary" size="md" className="w-full sm:w-auto h-10 justify-center" loading={busy}>
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Submit Footage
            </Button>
          </div>
        </form>

        {/* Compact 3-Tip Card beside form on desktop, above on mobile */}
        <aside aria-label="Quick tips" className="card-warm p-4 sm:p-5 space-y-3 order-first lg:order-last">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--accent-soft)] text-[var(--accent-primary)]">
              <VectorUploadTape className="h-4 w-4" />
            </span>
            <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
              Quick Tips
            </h3>
          </div>

          <ul className="space-y-2.5">
            {QUICK_TIPS.map((tip, idx) => (
              <li key={tip} className="flex items-center gap-2.5 text-[13px] text-[var(--text-secondary)]">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-[11px] font-semibold tabular-nums text-[var(--accent-primary)]">
                  {idx + 1}
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
