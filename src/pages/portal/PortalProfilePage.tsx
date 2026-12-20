import { useEffect, useState, type FormEvent } from 'react';
import { ExternalLink, Lock, Save } from 'lucide-react';
import { useClientPortal } from '../../store/clientPortalStore';
import { useAuthRole } from '../../store/authRoleStore';
import { updateClientOwnProfile } from '../../services/clientPortalService';
import { formatINR } from '../../lib/money';
import { formatDateIN } from '../../lib/dates';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { FieldWrapper, TextInput } from '../../components/ui/FormField';
import { useToast } from '../../components/ui/Toast';

export function PortalProfilePage() {
  const { client, activePackage, loading, error } = useClientPortal();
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
    return <p className="py-12 text-center text-[13.5px] text-[var(--text-muted)]">Loading profile...</p>;
  }
  if (error) {
    return (
      <div role="alert" className="rounded-[9px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] p-4 text-[13px] text-[var(--status-danger-text)]">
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
      <form onSubmit={handleSave} className="lg:col-span-7 card-surface p-5 space-y-4">
        <div>
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">Personal &amp; Channel Details</h2>
          <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
            You can update your contact details below. Package pricing and billing terms are managed by your studio admin.
          </p>
        </div>

        <FieldWrapper id="prof-channel" label="YouTube Channel / Business Name" helper="Managed by studio admin">
          <TextInput id="prof-channel" value={client?.channelName ?? ''} disabled />
        </FieldWrapper>

        <FieldWrapper id="prof-email" label="Account Email" helper="Managed by studio admin">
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
          <Button type="submit" variant="primary" disabled={saving}>
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </form>

      {/* Read-only package agreement */}
      <aside className="lg:col-span-5 card-surface p-5 space-y-4 self-start">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">Active Service Package</h3>
          <Badge tone="neutral" dot={false}>
            <Lock className="h-3 w-3 mr-1" aria-hidden="true" />
            Admin-managed
          </Badge>
        </div>

        {activePackage ? (
          <dl className="space-y-2.5 text-[13px]">
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--text-muted)]">Monthly Video Target</dt>
              <dd className="font-medium tabular-nums text-[var(--text-primary)]">{activePackage.monthlyVideoTarget} videos</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--text-muted)]">Editing Rate</dt>
              <dd className="font-medium tabular-nums text-[var(--text-primary)]">{formatINR(activePackage.editingRatePaise)} / video</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--text-muted)]">Channel Management</dt>
              <dd className="font-medium tabular-nums text-[var(--text-primary)]">{formatINR(activePackage.channelManagementFeePaise)} / month</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--text-muted)]">Advance Terms</dt>
              <dd className="font-medium tabular-nums text-[var(--text-primary)]">{activePackage.advancePaymentPercent}% advance</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--text-muted)]">Effective Since</dt>
              <dd className="font-medium tabular-nums text-[var(--text-primary)]">{formatDateIN(activePackage.effectiveFrom)}</dd>
            </div>
          </dl>
        ) : (
          <p className="text-[13px] text-[var(--text-muted)]">No active package configured yet.</p>
        )}

        <div className="border-t border-[var(--border-default)] pt-3 text-[12px] text-[var(--text-muted)]">
          Need to adjust your monthly video target or pricing agreement? Reach out to your studio admin directly.
        </div>
      </aside>
    </div>
  );
}
