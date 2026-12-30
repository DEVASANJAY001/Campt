import { useEffect, useState, type FormEvent } from 'react';
import {
  Moon,
  Sun,
  RotateCcw,
  Trash2,
  FlaskConical,
  Database,
  Check,
  History,
} from 'lucide-react';
import { VectorInvoiceRupee } from '../components/brand/StudioIcons';
import { useDataStore } from '../store/dataStore';
import { useTheme } from '../store/themeStore';
import { useToast } from '../components/ui/Toast';
import { formatRelativeTime } from '../lib/dates';
import { rupeesToPaise } from '../lib/money';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { FieldWrapper, TextArea, TextInput } from '../components/ui/FormField';
import { FirebaseAuthPanel } from '../components/auth/FirebaseAuthPanel';
import { AdminManagementSection } from '../components/settings/AdminManagementSection';

export function SettingsPage() {
  const {
    state,
    firebaseConfigured,
    updateSettings,
    updateServiceDefaultPrice,
    resetDemoData,
    clearToEmptyWorkspace,
    loadDemoData,
  } = useDataStore();
  const { theme, setTheme } = useTheme();
  const { pushToast } = useToast();

  const [businessName, setBusinessName] = useState(state.settings.businessName ?? '');
  const [logoUrl, setLogoUrl] = useState(state.settings.logoUrl ?? '');
  const [website, setWebsite] = useState(state.settings.website ?? '');
  const [email, setEmail] = useState(state.settings.email ?? '');
  const [phone, setPhone] = useState(state.settings.phone ?? '');
  const [address, setAddress] = useState(state.settings.address ?? '');
  const [invoicePrefix, setInvoicePrefix] = useState(state.settings.invoicePrefix ?? 'INV');
  const [nextInvoiceSeq, setNextInvoiceSeq] = useState(String(state.settings.nextInvoiceSequence ?? 1001));
  const [defaultTaxRatePercent, setDefaultTaxRatePercent] = useState(String(state.settings.defaultTaxRatePercent ?? 0));
  const [defaultPaymentTermsDays, setDefaultPaymentTermsDays] = useState(String(state.settings.defaultPaymentTermsDays ?? 7));
  const [defaultAdvancePercent, setDefaultAdvancePercent] = useState(String(state.settings.defaultAdvancePercent ?? 50));
  const [timezone, setTimezone] = useState(state.settings.timezone ?? 'Asia/Kolkata');
  const [paymentInstructions, setPaymentInstructions] = useState(state.settings.paymentInstructions ?? '');
  const [serviceDrafts, setServiceDrafts] = useState<Record<string, string>>({});
  const [logFilter, setLogFilter] = useState('all');

  useEffect(() => {
    setBusinessName(state.settings.businessName ?? '');
    setLogoUrl(state.settings.logoUrl ?? '');
    setWebsite(state.settings.website ?? '');
    setEmail(state.settings.email ?? '');
    setPhone(state.settings.phone ?? '');
    setAddress(state.settings.address ?? '');
    setInvoicePrefix(state.settings.invoicePrefix ?? 'INV');
    setNextInvoiceSeq(String(state.settings.nextInvoiceSequence ?? 1001));
    setDefaultTaxRatePercent(String(state.settings.defaultTaxRatePercent ?? 0));
    setDefaultPaymentTermsDays(String(state.settings.defaultPaymentTermsDays ?? 7));
    setDefaultAdvancePercent(String(state.settings.defaultAdvancePercent ?? 50));
    setTimezone(state.settings.timezone ?? 'Asia/Kolkata');
    setPaymentInstructions(state.settings.paymentInstructions ?? '');
  }, [state.settings]);

  useEffect(() => {
    const map: Record<string, string> = {};
    for (const s of state.services) {
      map[s.id] = String(s.defaultPricePaise / 100);
    }
    setServiceDrafts(map);
  }, [state.services]);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const parsedSeq = Math.max(state.settings.nextInvoiceSequence ?? 1001, Math.round(Number(nextInvoiceSeq) || 1001));
    updateSettings({
      businessName: businessName.trim(),
      logoUrl: logoUrl.trim() || undefined,
      website: website.trim() || undefined,
      email: email.trim(),
      phone: phone.trim(),
      address: address.trim(),
      invoicePrefix: invoicePrefix.trim().toUpperCase() || 'INV',
      nextInvoiceSequence: parsedSeq,
      defaultTaxRatePercent: Math.max(0, Number(defaultTaxRatePercent) || 0),
      defaultPaymentTermsDays: Math.max(1, Number(defaultPaymentTermsDays) || 7),
      defaultAdvancePercent: Math.min(100, Math.max(0, Number(defaultAdvancePercent) || 50)),
      timezone: timezone.trim() || 'Asia/Kolkata',
      paymentInstructions: paymentInstructions.trim(),
    });
    pushToast('Business & billing settings saved.');
  };

  const saveServiceRate = async (serviceId: string) => {
    try {
      const paise = rupeesToPaise(serviceDrafts[serviceId] || '0');
      await updateServiceDefaultPrice(serviceId, paise);
      pushToast('Default price updated. Historical client packages & issued invoices are unchanged.');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Invalid price.', 'error');
    }
  };

  const filteredLogs = state.activityLogs.filter(
    (l) => logFilter === 'all' || l.entityType === logFilter,
  );

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <p className="text-[11.5px] font-semibold uppercase tracking-[0.07em] text-[var(--text-muted)]">
          Studio Configuration
        </p>
        <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
          Workspace appearance, billing defaults, pricing &amp; access control.
        </p>
      </div>

      {/* Account & Firebase */}
      <section className="card-surface p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Database className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              Account &amp; Database Connection
            </h2>
            <p className="mt-1 text-[12.5px] text-[var(--text-muted)]">
              Firebase Authentication &amp; Cloud Firestore admin access.
            </p>
          </div>
          <Badge tone={firebaseConfigured ? 'success' : 'warning'}>
            {firebaseConfigured ? 'Firebase Configured' : 'Demo Mode'}
          </Badge>
        </div>

        <FirebaseAuthPanel />

        {!firebaseConfigured && (
          <div className="flex flex-wrap items-center gap-2.5 border-t border-[var(--border-default)] pt-4">
            {state.isDemoMode ? (
              <>
                <Button variant="secondary" size="sm" onClick={() => { resetDemoData(); pushToast('Demo dataset restored.'); }}>
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Reset Demo Data
                </Button>
                <Button variant="danger" size="sm" onClick={() => { clearToEmptyWorkspace(); pushToast('Cleared to empty workspace.', 'info'); }}>
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Clear to Empty Workspace
                </Button>
              </>
            ) : (
              <Button variant="secondary" size="sm" onClick={() => { loadDemoData(); pushToast('Loaded sample demo dataset.', 'info'); }}>
                <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" /> Load Sample Demo Data
              </Button>
            )}
          </div>
        )}
      </section>

      {/* Appearance */}
      <section className="card-surface p-5 space-y-3">
        <div>
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">Appearance</h2>
          <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)]">
            Switch between warm daylight paper and night studio surfaces.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant={theme === 'light' ? 'primary' : 'secondary'}
            size="sm"
            aria-pressed={theme === 'light'}
            onClick={() => setTheme('light')}
          >
            <Sun className="h-3.5 w-3.5" aria-hidden="true" /> Studio Paper (Light)
          </Button>
          <Button
            variant={theme === 'dark' ? 'primary' : 'secondary'}
            size="sm"
            aria-pressed={theme === 'dark'}
            onClick={() => setTheme('dark')}
          >
            <Moon className="h-3.5 w-3.5" aria-hidden="true" /> Studio Night (Dark)
          </Button>
        </div>
      </section>

      {/* Business & Invoice Settings */}
      <form onSubmit={handleSave} className="card-surface p-5 space-y-4">
        <div>
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">Business &amp; Invoice Settings</h2>
          <p className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
            Currency locked to <strong>INR (₹)</strong> · Default timezone: <strong>Asia/Kolkata</strong>.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FieldWrapper id="set-name" label="Business Name">
            <TextInput id="set-name" value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="Your studio name" />
          </FieldWrapper>
          <FieldWrapper id="set-email" label="Billing Email">
            <TextInput id="set-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="billing@yourdomain.com" />
          </FieldWrapper>
          <FieldWrapper id="set-phone" label="Phone">
            <TextInput id="set-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 ..." />
          </FieldWrapper>
          <FieldWrapper id="set-web" label="Website / Social Link">
            <TextInput id="set-web" type="url" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://yourstudio.in" />
          </FieldWrapper>
          <FieldWrapper id="set-logo" label="Logo URL (Optional)" className="sm:col-span-2">
            <div className="flex items-center gap-3">
              <TextInput id="set-logo" type="url" value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="https://.../logo.png" />
              {logoUrl && (
                <img src={logoUrl} alt="Business logo preview" className="h-9 w-9 rounded-[7px] object-contain border border-[var(--border-default)] bg-white shrink-0" />
              )}
            </div>
          </FieldWrapper>
          <FieldWrapper id="set-addr" label="Business Address" className="sm:col-span-2">
            <TextInput id="set-addr" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, City, State, PIN" />
          </FieldWrapper>
        </div>

        <div className="border-t border-[var(--border-default)] pt-4 grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          <FieldWrapper id="set-prefix" label="Invoice Prefix">
            <TextInput id="set-prefix" value={invoicePrefix} onChange={(e) => setInvoicePrefix(e.target.value)} />
          </FieldWrapper>
          <FieldWrapper id="set-seq" label="Next Invoice #">
            <TextInput id="set-seq" type="number" min={state.settings.nextInvoiceSequence} value={nextInvoiceSeq} onChange={(e) => setNextInvoiceSeq(e.target.value)} />
          </FieldWrapper>
          <FieldWrapper id="set-tz" label="Timezone">
            <TextInput id="set-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)} />
          </FieldWrapper>
          <FieldWrapper id="set-tax" label="Default GST / Tax (%)">
            <TextInput id="set-tax" type="number" min="0" max="50" value={defaultTaxRatePercent} onChange={(e) => setDefaultTaxRatePercent(e.target.value)} />
          </FieldWrapper>
          <FieldWrapper id="set-terms" label="Due Period (days)">
            <TextInput id="set-terms" type="number" min="1" max="90" value={defaultPaymentTermsDays} onChange={(e) => setDefaultPaymentTermsDays(e.target.value)} />
          </FieldWrapper>
          <FieldWrapper id="set-adv" label="Default Advance (%)">
            <TextInput id="set-adv" type="number" min="0" max="100" value={defaultAdvancePercent} onChange={(e) => setDefaultAdvancePercent(e.target.value)} />
          </FieldWrapper>
        </div>

        <FieldWrapper id="set-inst" label="Payment Instructions (shown on invoices)">
          <TextArea id="set-inst" value={paymentInstructions} onChange={(e) => setPaymentInstructions(e.target.value)} placeholder="Your UPI ID, bank account, IFSC..." />
        </FieldWrapper>

        <div className="flex justify-end">
          <Button type="submit" variant="primary" size="sm">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Save Settings
          </Button>
        </div>
      </form>

      {/* Default Pricing Catalog */}
      <section className="card-surface overflow-hidden">
        <div className="border-b border-[var(--border-default)] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <VectorInvoiceRupee className="h-4 w-4 text-[var(--accent-primary)]" />
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">Default Service Pricing</h2>
          </div>
          <span className="text-[11.5px] text-[var(--text-muted)]">Existing client packages &amp; invoices stay unchanged</span>
        </div>
        <div className="divide-y divide-[var(--border-default)]">
          {state.services.map((srv) => (
            <div key={srv.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-[var(--bg-hover)] transition-colors">
              <div>
                <p className="text-[13.5px] font-medium text-[var(--text-primary)]">{srv.name}</p>
                <p className="text-[11.5px] text-[var(--text-muted)]">Per {srv.unitLabel} · {srv.pricingMode.replace('_', ' ')}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[13px] text-[var(--text-muted)]">₹</span>
                <input
                  type="number"
                  min="0"
                  aria-label={`Default rate for ${srv.name}`}
                  value={serviceDrafts[srv.id] ?? ''}
                  onChange={(e) => setServiceDrafts((prev) => ({ ...prev, [srv.id]: e.target.value }))}
                  className="h-8 w-24 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 text-[13px] tabular-nums focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
                />
                <Button variant="secondary" size="sm" onClick={() => void saveServiceRate(srv.id)}>
                  Save
                </Button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Admin Management */}
      <AdminManagementSection />

      {/* Immutable Activity Log */}
      <section className="card-surface overflow-hidden">
        <div className="border-b border-[var(--border-default)] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">Activity History</h2>
            <Badge tone="neutral" dot={false}>Read-only</Badge>
          </div>
          <select
            aria-label="Filter activity log"
            value={logFilter}
            onChange={(e) => setLogFilter(e.target.value)}
            className="h-8 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 text-[12px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
          >
            <option value="all">All Actions</option>
            <option value="client">Clients</option>
            <option value="video">Videos</option>
            <option value="invoice">Invoices</option>
            <option value="payment">Payments</option>
            <option value="service">Pricing</option>
            <option value="settings">Settings</option>
          </select>
        </div>
        {filteredLogs.length === 0 ? (
          <p className="px-5 py-6 text-center text-[13px] text-[var(--text-muted)]">No activity recorded yet.</p>
        ) : (
          <ul className="divide-y divide-[var(--border-default)] max-h-[340px] overflow-y-auto">
            {filteredLogs.slice(0, 40).map((log) => (
              <li key={log.id} className="px-5 py-2.5 flex items-start justify-between gap-3 text-[12.5px]">
                <div>
                  <p className="text-[var(--text-primary)]">
                    <span className="font-medium">{log.action}</span>{' '}
                    <span className="text-[var(--text-secondary)]">· {log.entityLabel}</span>
                  </p>
                  <p className="text-[11.5px] text-[var(--text-muted)]">{log.details} — By {log.actorName}</p>
                </div>
                <span className="text-[11px] text-[var(--text-muted)] tabular-nums whitespace-nowrap">
                  {formatRelativeTime(log.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
