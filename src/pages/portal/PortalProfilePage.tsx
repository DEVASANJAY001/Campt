import { useEffect, useState, type FormEvent } from 'react';
import { ExternalLink, Save } from 'lucide-react';
import { VectorFilmCut } from '../../components/brand/StudioIcons';
import { useClientPortal } from '../../store/clientPortalStore';
import { useAuthRole } from '../../store/authRoleStore';
import { updateClientOwnProfile } from '../../services/clientPortalService';
import { currentMonthKey } from '../../lib/dates';
import { Button } from '../../components/ui/Button';
import { FieldWrapper, TextInput } from '../../components/ui/FormField';
import { PackageBreakdownCard } from '../../components/billing/PackageBreakdownCard';
import { PageSkeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../components/ui/Toast';

export function PortalProfilePage() {
  const { client, activePackage, videos, loading, error } = useClientPortal();
  const { clientId, account } = useAuthRole();
  const { pushToast } = useToast();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [youtubeChannelUrl, setYoutubeChannelUrl] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (client) {
      setName(client.name);
      setPhone(client.phone);
      setYoutubeChannelUrl(client.youtubeChannelUrl);
    }
  }, [client]);

  if (loading) {
    return <PageSkeleton />;
  }
  if (error) {
    return (
      <div role="alert" className="rounded-[12px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] p-4 text-[13px] text-[var(--status-danger-text)]">
        {error}
      </div>
    );
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!clientId) return;
    if (!name.trim()) {
      pushToast('Contact name is required.', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateClientOwnProfile(clientId, {
        name: name.trim(),
        phone: phone.trim(),
        youtubeChannelUrl: youtubeChannelUrl.trim(),
      });
      pushToast('Profile details updated.');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to save profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Editable personal contact fields */}
      <form onSubmit={handleSave} className="lg:col-span-7 card-surface overflow-hidden">
        <div className="border-b border-[var(--border-default)] bg-[var(--bg-warm-tint)]/65 px-5 py-4 flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <VectorFilmCut className="h-4.5 w-4.5" />
          </span>
          <div>
            <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)]">Channel &amp; Contact Details</h2>
            <p className="text-[12.5px] text-[var(--text-muted)]">Update your contact info below.</p>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <FieldWrapper id="prof-channel" label="YouTube Channel / Business Name" helper="Managed by studio">
            <TextInput id="prof-channel" value={client?.channelName ?? ''} disabled />
          </FieldWrapper>

          <FieldWrapper id="prof-email" label="Account Email" helper="Managed by studio">
            <TextInput id="prof-email" value={account?.email || client?.email || ''} disabled />
          </FieldWrapper>

          <FieldWrapper id="prof-name" label="Contact Name" required>
            <TextInput id="prof-name" value={name} onChange={(e) => setName(e.target.value)} required />
          </FieldWrapper>

          <FieldWrapper id="prof-phone" label="Phone / WhatsApp Number">
            <TextInput id="prof-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </FieldWrapper>

          <FieldWrapper id="prof-yt" label="YouTube Channel URL">
            <div className="flex gap-2">
              <TextInput
                id="prof-yt"
                type="url"
                placeholder="https://youtube.com/@yourchannel"
                value={youtubeChannelUrl}
                onChange={(e) => setYoutubeChannelUrl(e.target.value)}
              />
              {youtubeChannelUrl && (
                <a href={youtubeChannelUrl} target="_blank" rel="noreferrer" className="shrink-0">
                  <Button type="button" variant="secondary" size="icon" aria-label="Open YouTube channel">
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </a>
              )}
            </div>
          </FieldWrapper>

          <div className="pt-2">
            <Button type="submit" variant="primary" loading={saving}>
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              Save Changes
            </Button>
          </div>
        </div>
      </form>

      {/* Read-only itemized package breakdown */}
      <aside className="lg:col-span-5 space-y-3 self-start">
        <PackageBreakdownCard
          activePackage={activePackage}
          videos={videos}
          monthKey={currentMonthKey()}
          readOnly
          planOnly
        />
        <p className="px-1 text-[12px] text-[var(--text-muted)]">
          Need to adjust your monthly quota or rate? Message your studio admin.
        </p>
      </aside>
    </div>
  );
}
