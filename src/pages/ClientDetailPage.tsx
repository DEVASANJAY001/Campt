import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ExternalLink,
  Mail,
  Phone,
  Pencil,
  Video as VideoIcon,
  FilePlus2,
  CreditCard,
  Archive,
  RotateCcw,
  PauseCircle,
  PlayCircle,
  History,
  Check,
  Send,
  CheckCircle2,
  Download,
  type LucideIcon,
} from 'lucide-react';
import {
  VectorFilmCut,
  VectorInvoiceRupee,
  VectorScheduleCal,
} from '../components/brand/StudioIcons';
import { downloadPaymentReceiptPdf } from '../lib/receiptPdf';
import { useDataStore } from '../store/dataStore';
import { getEffectiveInvoiceStatus } from '../store/selectors';
import { CLIENT_PAYMENT_STATUS_META, getClientPaymentStatus } from '../lib/clientRules';
import { formatINR } from '../lib/money';
import { currentMonthKey, formatDateIN, formatMonthLabel, formatRelativeTime, formatShortDateIN } from '../lib/dates';
import {
  INVOICE_STATUS_META,
  PAYMENT_KIND_LABELS,
  PAYMENT_METHOD_LABELS,
  VIDEO_STATUS_META,
  type AccountStatus,
  type VideoStatus,
} from '../types/domain';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EditClientModal } from '../components/modals/EditClientModal';
import { AddVideoModal } from '../components/modals/AddVideoModal';
import { CreateInvoiceModal } from '../components/modals/CreateInvoiceModal';
import { RecordPaymentModal } from '../components/modals/RecordPaymentModal';
import { ClientPortalAccessPanel } from '../components/clients/ClientPortalAccessPanel';
import { PackageBreakdownCard } from '../components/billing/PackageBreakdownCard';
import { useToast } from '../components/ui/Toast';

type DetailTab = 'overview' | 'videos' | 'calendar' | 'invoices' | 'payments' | 'addons' | 'portal' | 'activity';

const TABS: { id: DetailTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'videos', label: 'Videos' },
  { id: 'calendar', label: 'Content Calendar' },
  { id: 'invoices', label: 'Invoices' },
  { id: 'payments', label: 'Payments' },
  { id: 'addons', label: 'Additional Services' },
  { id: 'portal', label: 'Portal Access' },
  { id: 'activity', label: 'Activity' },
];

export function ClientDetailPage() {
  const { clientId } = useParams<{ clientId: string }>();
  const { state, updateClient, updateVideoStatus, updateInvoiceStatus, verifyPayment, setClientAccountStatus } = useDataStore();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<DetailTab>('overview');
  const [editOpen, setEditOpen] = useState(false);
  const [addVideoOpen, setAddVideoOpen] = useState(false);
  const [createInvOpen, setCreateInvOpen] = useState(false);
  const [payInvoiceId, setPayInvoiceId] = useState<string | undefined>(undefined);
  const [payOpen, setPayOpen] = useState(false);
  const [confirmStatus, setConfirmStatus] = useState<AccountStatus | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);
  const [mgmtConfirmOpen, setMgmtConfirmOpen] = useState(false);
  const [mgmtBusy, setMgmtBusy] = useState(false);

  const client = state.clients.find((c) => c.id === clientId);
  const monthKey = currentMonthKey();

  const packageHistory = useMemo(
    () =>
      state.clientPackages
        .filter((p) => p.clientId === clientId)
        .sort((a, b) => Number(b.isActive) - Number(a.isActive) || b.createdAt.localeCompare(a.createdAt)),
    [state.clientPackages, clientId],
  );
  const activePackage = packageHistory.find((p) => p.isActive);

  const clientVideos = useMemo(
    () => state.videos.filter((v) => v.clientId === clientId).sort((a, b) => b.receivedDate.localeCompare(a.receivedDate)),
    [state.videos, clientId],
  );
  const scheduledVideos = useMemo(
    () =>
      clientVideos
        .filter((v) => v.scheduledPublishDate)
        .sort((a, b) => (a.scheduledPublishDate || '').localeCompare(b.scheduledPublishDate || '')),
    [clientVideos],
  );
  const clientInvoices = useMemo(
    () =>
      state.invoices
        .filter((i) => i.clientId === clientId)
        .sort((a, b) => b.issueDate.localeCompare(a.issueDate) || b.invoiceNumber.localeCompare(a.invoiceNumber)),
    [state.invoices, clientId],
  );
  const clientPayments = useMemo(
    () => state.payments.filter((p) => p.clientId === clientId).sort((a, b) => b.paymentDate.localeCompare(a.paymentDate)),
    [state.payments, clientId],
  );
  const clientActivity = useMemo(() => {
    const relatedIds = new Set([
      clientId,
      ...clientVideos.map((v) => v.id),
      ...clientInvoices.map((i) => i.id),
      ...clientPayments.map((p) => p.id),
    ]);
    return state.activityLogs.filter((l) => relatedIds.has(l.entityId));
  }, [state.activityLogs, clientId, clientVideos, clientInvoices, clientPayments]);

  if (!client) {
    return (
      <div className="space-y-4">
        <Link
          to="/clients"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--accent-primary)] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Clients
        </Link>
        <EmptyState
          icon={History}
          title="Client not found"
          description="This client record does not exist or may have been cleared in Demo Mode."
        />
      </div>
    );
  }

  const addonServices = state.services.filter((s) => s.category === 'addon' && s.isActive);
  const catalogMgmtFeePaise = state.services.find((s) => s.code === 'YT_MGMT')?.defaultPricePaise ?? 150000;
  const hasManagement = (activePackage?.channelManagementFeePaise ?? 0) > 0;
  const handleConfirmToggleMgmt = async () => {
    if (!activePackage) return;
    setMgmtBusy(true);
    try {
      const nextFeePaise = hasManagement ? 0 : catalogMgmtFeePaise;
      await updateClient(client.id, {
        name: client.name,
        channelName: client.channelName,
        email: client.email,
        phone: client.phone,
        youtubeChannelUrl: client.youtubeChannelUrl,
        serviceStartDate: client.serviceStartDate,
        billingCycleStartDay: client.billingCycleStartDay,
        paymentDueDays: client.paymentDueDays,
        monthlyVideoTarget: activePackage.monthlyVideoTarget,
        editingRatePaise: activePackage.editingRatePaise,
        channelManagementFeePaise: nextFeePaise,
        advancePaymentPercent: activePackage.advancePaymentPercent,
        serviceRateOverrides: activePackage.serviceRateOverrides,
        notes: client.notes,
        accountStatus: client.accountStatus,
      });
      pushToast(
        hasManagement
          ? `Removed Channel Management from "${client.channelName}". Historical rate archived.`
          : `Added Channel Management (${formatINR(nextFeePaise, { compact: true })}/mo) to "${client.channelName}".`,
      );
      setMgmtConfirmOpen(false);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update plan.', 'error');
    } finally {
      setMgmtBusy(false);
    }
  };
  const monthlyPackagePaise = activePackage
    ? activePackage.monthlyVideoTarget * activePackage.editingRatePaise + activePackage.channelManagementFeePaise
    : 0;
  const videosThisMonth = clientVideos.filter((v) => v.receivedDate.startsWith(monthKey));
  const completedThisMonth = videosThisMonth.filter(
    (v) => v.status === 'approved' || v.status === 'scheduled' || v.status === 'published',
  ).length;
  const target = activePackage?.monthlyVideoTarget ?? 0;
  const progressPct = target > 0 ? Math.min(100, Math.round((completedThisMonth / target) * 100)) : 0;

  const totalCollectedPaise = clientPayments
    .filter((p) => p.status === 'verified')
    .reduce((sum, p) => sum + p.amountPaise, 0);
  const outstandingPaise = clientInvoices
    .filter((i) => {
      const eff = getEffectiveInvoiceStatus(i);
      return eff !== 'cancelled' && eff !== 'draft' && eff !== 'paid';
    })
    .reduce((sum, i) => sum + i.balancePaise, 0);
  const paymentStatus = getClientPaymentStatus(clientInvoices);
  const payMeta = CLIENT_PAYMENT_STATUS_META[paymentStatus];
  const invMap = new Map(clientInvoices.map((i) => [i.id, i]));

  const handleConfirmStatus = async () => {
    if (!confirmStatus) return;
    setStatusBusy(true);
    try {
      await setClientAccountStatus(client.id, confirmStatus);
      pushToast(
        confirmStatus === 'archived'
          ? `Archived "${client.channelName}".`
          : confirmStatus === 'paused'
            ? `Deactivated "${client.channelName}".`
            : `Activated "${client.channelName}".`,
      );
      setConfirmStatus(null);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update client status.', 'error');
    } finally {
      setStatusBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[12.5px] text-[var(--text-muted)]">
        <Link to="/clients" className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] font-medium">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Clients
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-[var(--text-primary)] font-medium truncate">{client.channelName}</span>
      </nav>

      {/* Header Card */}
      <div className="card-warm p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] border border-[var(--accent-primary)]/15 text-[15px] font-semibold text-[var(--accent-soft-text)]">
            {client.channelName.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[var(--text-primary)] truncate">
                {client.channelName}
              </h2>
              <Badge
                tone={
                  client.accountStatus === 'active'
                    ? 'success'
                    : client.accountStatus === 'paused'
                      ? 'warning'
                      : 'neutral'
                }
              >
                {client.accountStatus === 'active'
                  ? 'Active'
                  : client.accountStatus === 'paused'
                    ? 'Inactive'
                    : 'Archived'}
              </Badge>
              <Badge tone={payMeta.tone}>{payMeta.label}</Badge>
            </div>
            <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
              {client.name} · Client ID: <span className="font-mono text-[11.5px] text-[var(--text-muted)]">{client.id}</span>
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                {client.email}
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                {client.phone}
              </span>
              {client.youtubeChannelUrl && (
                <a
                  href={client.youtubeChannelUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
                >
                  YouTube Channel
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit Client
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setAddVideoOpen(true)} disabled={client.accountStatus === 'archived'}>
            <VideoIcon className="h-3.5 w-3.5" aria-hidden="true" />
            Add Video
          </Button>
          <Button variant="primary" size="sm" onClick={() => setCreateInvOpen(true)}>
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            Create Invoice
          </Button>
          {client.accountStatus === 'active' && (
            <Button variant="ghost" size="sm" onClick={() => setConfirmStatus('paused')}>
              <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Deactivate
            </Button>
          )}
          {client.accountStatus !== 'active' && (
            <Button variant="ghost" size="sm" onClick={() => setConfirmStatus('active')}>
              <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Activate
            </Button>
          )}
          {client.accountStatus !== 'archived' ? (
            <Button variant="ghost" size="sm" onClick={() => setConfirmStatus('archived')}>
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              Archive
            </Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setConfirmStatus('active')}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Restore
            </Button>
          )}
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="card-surface p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-medium text-[var(--text-muted)]">Monthly Package</p>
            <VectorInvoiceRupee className="h-4 w-4 text-[var(--accent-primary)]" />
          </div>
          <p className="mt-1 text-[22px] font-semibold tabular-nums text-[var(--text-primary)]">
            {formatINR(monthlyPackagePaise, { compact: true })}
          </p>
          <p className="mt-0.5 text-[12px] text-[var(--text-muted)] tabular-nums">
            {activePackage
              ? `${activePackage.monthlyVideoTarget} × ${formatINR(activePackage.editingRatePaise, { compact: true })} + ${formatINR(activePackage.channelManagementFeePaise, { compact: true })} mgmt`
              : 'No active package'}
          </p>
        </div>

        <div className="card-surface p-4">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-medium text-[var(--text-muted)]">
              Video Progress ({formatMonthLabel(monthKey)})
            </span>
            <span className="font-semibold tabular-nums text-[var(--text-primary)]">{progressPct}%</span>
          </div>
          <p className="mt-1 text-[22px] font-semibold tabular-nums text-[var(--text-primary)]">
            {completedThisMonth} <span className="text-[15px] font-normal text-[var(--text-muted)]">/ {target}</span>
          </p>
          <div
            className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]"
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Monthly video target progress"
          >
            <div
              className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="card-surface p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-medium text-[var(--text-muted)]">Total Collected</p>
            <VectorInvoiceRupee className="h-4 w-4 text-[var(--status-success-text)]" />
          </div>
          <p className="mt-1 text-[22px] font-semibold tabular-nums text-[var(--status-success-text)]">
            {formatINR(totalCollectedPaise, { compact: true })}
          </p>
          <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
            {clientPayments.filter((p) => p.status === 'verified').length} verified payments
          </p>
        </div>

        <div className="card-surface p-4">
          <p className="text-[12px] font-medium text-[var(--text-muted)]">Outstanding Balance</p>
          <p className="mt-1 text-[22px] font-semibold tabular-nums text-[var(--text-primary)]">
            {formatINR(outstandingPaise, { compact: true })}
          </p>
          <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
            {activePackage ? `${activePackage.advancePaymentPercent}% advance policy` : '—'}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="overflow-x-auto no-scrollbar">
        <div
          role="tablist"
          aria-label="Client workspace sections"
          className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-1 min-w-max"
        >
          {TABS.map((t) => {
            const active = tab === t.id;
            const count =
              t.id === 'videos'
                ? clientVideos.length
                : t.id === 'calendar'
                  ? scheduledVideos.length
                  : t.id === 'invoices'
                    ? clientInvoices.length
                    : t.id === 'payments'
                      ? clientPayments.length
                      : undefined;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-[7px] px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap transition-all duration-150 ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t.label}
                {typeof count === 'number' && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                      active
                        ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                        : 'bg-[var(--bg-surface)]/70 text-[var(--text-muted)]'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      {tab === 'overview' && (
        <div className="space-y-5">
          <PackageBreakdownCard
            activePackage={activePackage}
            videos={clientVideos}
            monthKey={monthKey}
            onEditPackage={() => setEditOpen(true)}
            onToggleChannelManagement={activePackage ? () => setMgmtConfirmOpen(true) : undefined}
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 card-surface p-5 space-y-4">
            <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">Client Information</h3>
            <dl className="space-y-2.5 text-[13px]">
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Start Date</dt>
                <dd className="font-medium text-[var(--text-primary)] tabular-nums">{formatDateIN(client.serviceStartDate)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Billing Cycle Starts</dt>
                <dd className="font-medium text-[var(--text-primary)] tabular-nums">Day {client.billingCycleStartDay} of month</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Payment Due Terms</dt>
                <dd className="font-medium text-[var(--text-primary)] tabular-nums">{client.paymentDueDays} days after issue</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--text-muted)]">Advance Requirement</dt>
                <dd className="font-medium text-[var(--text-primary)] tabular-nums">{activePackage?.advancePaymentPercent ?? 0}%</dd>
              </div>
            </dl>
            <div className="border-t border-[var(--border-default)] pt-3">
              <p className="text-[12px] font-medium text-[var(--text-muted)] mb-1">Notes</p>
              <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed whitespace-pre-wrap">
                {client.notes || 'No notes recorded for this client.'}
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 card-surface overflow-hidden">
            <div className="border-b border-[var(--border-default)] px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                  Package &amp; Pricing History
                </h3>
              </div>
              <span className="text-[11.5px] text-[var(--text-muted)]">Historical rates preserved</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)]/60 text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    <th className="px-5 py-2.5">Effective</th>
                    <th className="px-3 py-2.5 text-right">Target</th>
                    <th className="px-3 py-2.5 text-right">Edit Rate</th>
                    <th className="px-3 py-2.5 text-right">Mgmt Fee</th>
                    <th className="px-5 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-default)] text-[13px]">
                  {packageHistory.map((pkg) => (
                    <tr key={pkg.id}>
                      <td className="px-5 py-3 tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                        {formatDateIN(pkg.effectiveFrom)}
                        {pkg.effectiveTo ? ` → ${formatDateIN(pkg.effectiveTo)}` : ''}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-[var(--text-primary)]">
                        {pkg.monthlyVideoTarget} vids
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-[var(--text-primary)]">
                        {formatINR(pkg.editingRatePaise, { compact: true })}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-[var(--text-primary)]">
                        {formatINR(pkg.channelManagementFeePaise, { compact: true })}
                      </td>
                      <td className="px-5 py-3">
                        <Badge tone={pkg.isActive ? 'success' : 'neutral'}>
                          {pkg.isActive ? 'Active' : 'Archived'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          </div>
        </div>
      )}

      {tab === 'videos' && (
        clientVideos.length === 0 ? (
          <EmptyState
            icon={VectorFilmCut as unknown as LucideIcon}
            title="No videos logged for this client"
            description="Add raw footage to start tracking editing progress and deadlines."
            actionLabel="Add Video"
            onAction={() => setAddVideoOpen(true)}
          />
        ) : (
          <div className="card-surface overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)]/60 text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  <th className="px-5 py-3">Video</th>
                  <th className="px-3 py-3 hidden sm:table-cell">Editor</th>
                  <th className="px-3 py-3 hidden sm:table-cell">Deadline</th>
                  <th className="px-3 py-3 text-right hidden md:table-cell">Snapshotted Rate</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3">Billing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)] text-[13px]">
                {clientVideos.map((v) => (
                  <tr key={v.id} className="hover:bg-[var(--bg-hover)] transition-colors">
                    <td className="px-5 py-3">
                      <Link
                        to={`/videos/${v.id}`}
                        className="font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] hover:underline"
                      >
                        {v.title}
                      </Link>
                      <p className="text-[12px] text-[var(--text-muted)]">Received {formatShortDateIN(v.receivedDate)} · {v.durationMinutes} min</p>
                    </td>
                    <td className="px-3 py-3 text-[var(--text-secondary)] hidden sm:table-cell">{v.assignedEditor}</td>
                    <td className="px-3 py-3 tabular-nums text-[var(--text-muted)] hidden sm:table-cell">{formatShortDateIN(v.deadline)}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-[var(--text-primary)] hidden md:table-cell">
                      {formatINR(v.editingRatePaise, { compact: true })}
                    </td>
                    <td className="px-3 py-3">
                      <select
                        aria-label={`Change status for ${v.title}`}
                        value={v.status}
                        onChange={(e) => {
                          const next = e.target.value as VideoStatus;
                          updateVideoStatus(v.id, next);
                          pushToast(`Updated "${v.title}" to ${VIDEO_STATUS_META[next].label}.`);
                        }}
                        className="h-8 rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 text-[12px]"
                      >
                        {(Object.keys(VIDEO_STATUS_META) as VideoStatus[])
                          .sort((a, b) => VIDEO_STATUS_META[a].order - VIDEO_STATUS_META[b].order)
                          .map((st) => (
                            <option key={st} value={st}>{VIDEO_STATUS_META[st].label}</option>
                          ))}
                      </select>
                    </td>
                    <td className="px-5 py-3">
                      <Badge tone={v.billingStatus === 'invoiced' ? 'success' : v.billingStatus === 'eligible' ? 'info' : 'neutral'}>
                        {v.billingStatus.charAt(0).toUpperCase() + v.billingStatus.slice(1)}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'calendar' && (
        scheduledVideos.length === 0 ? (
          <EmptyState
            icon={VectorScheduleCal as unknown as LucideIcon}
            title="No scheduled uploads"
            description="Assign a target publish date on any video to view it on this client's content calendar."
          />
        ) : (
          <div className="card-surface divide-y divide-[var(--border-default)]">
            {scheduledVideos.map((v) => (
              <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-[var(--bg-hover)] transition-colors">
                <div>
                  <p className="font-medium text-[13.5px] text-[var(--text-primary)]">{v.title}</p>
                  <p className="text-[12px] text-[var(--text-muted)]">Editor: {v.assignedEditor} · Deadline {formatShortDateIN(v.deadline)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone={VIDEO_STATUS_META[v.status].tone}>{VIDEO_STATUS_META[v.status].shortLabel}</Badge>
                  <span className="text-[13px] font-medium tabular-nums text-[var(--text-primary)]">
                    {formatDateIN(v.scheduledPublishDate)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'invoices' && (
        clientInvoices.length === 0 ? (
          <EmptyState
            icon={FilePlus2}
            title="No invoices yet"
            description="Generate a draft invoice using this client's active package pricing."
            actionLabel="Create Invoice"
            onAction={() => setCreateInvOpen(true)}
          />
        ) : (
          <div className="card-surface overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)]/60 text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  <th className="px-5 py-3">Invoice #</th>
                  <th className="px-3 py-3 hidden sm:table-cell">Period</th>
                  <th className="px-3 py-3 hidden md:table-cell">Due</th>
                  <th className="px-3 py-3 text-right">Total</th>
                  <th className="px-3 py-3 text-right">Balance</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)] text-[13px]">
                {clientInvoices.map((inv) => {
                  const eff = getEffectiveInvoiceStatus(inv);
                  const meta = INVOICE_STATUS_META[eff];
                  return (
                    <tr key={inv.id} className="hover:bg-[var(--bg-hover)] transition-colors">
                      <td className="px-5 py-3 font-medium tabular-nums text-[var(--text-primary)]">
                        <Link to={`/invoices/${inv.id}`} className="hover:text-[var(--accent-primary)] hover:underline">
                          {inv.invoiceNumber}
                        </Link>
                      </td>
                      <td className="px-3 py-3 text-[var(--text-muted)] tabular-nums hidden sm:table-cell">
                        {formatShortDateIN(inv.billingPeriodStart)} – {formatShortDateIN(inv.billingPeriodEnd)}
                      </td>
                      <td className="px-3 py-3 text-[var(--text-muted)] tabular-nums hidden md:table-cell">{formatDateIN(inv.dueDate)}</td>
                      <td className="px-3 py-3 text-right font-medium tabular-nums text-[var(--text-primary)]">{formatINR(inv.grandTotalPaise)}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-[var(--text-secondary)]">{formatINR(inv.balancePaise)}</td>
                      <td className="px-3 py-3"><Badge tone={meta.tone}>{meta.label}</Badge></td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {inv.status === 'draft' && (
                            <Button variant="secondary" size="sm" onClick={() => { updateInvoiceStatus(inv.id, 'approved'); pushToast(`${inv.invoiceNumber} approved.`); }}>
                              <Check className="h-3.5 w-3.5" aria-hidden="true" /> Approve
                            </Button>
                          )}
                          {inv.status === 'approved' && (
                            <Button variant="secondary" size="sm" onClick={() => { updateInvoiceStatus(inv.id, 'sent'); pushToast(`${inv.invoiceNumber} marked Sent.`); }}>
                              <Send className="h-3.5 w-3.5" aria-hidden="true" /> Send
                            </Button>
                          )}
                          {eff !== 'paid' && eff !== 'cancelled' && eff !== 'draft' && inv.balancePaise > 0 && (
                            <Button variant="secondary" size="sm" onClick={() => { setPayInvoiceId(inv.id); setPayOpen(true); }}>
                              <CreditCard className="h-3.5 w-3.5" aria-hidden="true" /> Pay
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'payments' && (
        clientPayments.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title="No payments recorded"
            description="Verified payments against this client's invoices will appear here."
          />
        ) : (
          <div className="card-surface overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)]/60 text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-3 py-3">Invoice</th>
                  <th className="px-3 py-3 hidden md:table-cell">Method</th>
                  <th className="px-3 py-3 hidden sm:table-cell">Ref</th>
                  <th className="px-3 py-3 text-right">Amount</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)] text-[13px]">
                {clientPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-[var(--bg-hover)] transition-colors">
                    <td className="px-5 py-3 tabular-nums text-[var(--text-muted)]">{formatDateIN(p.paymentDate)}</td>
                    <td className="px-3 py-3 tabular-nums font-medium text-[var(--text-primary)]">{invMap.get(p.invoiceId)?.invoiceNumber ?? '—'}</td>
                    <td className="px-3 py-3 text-[var(--text-secondary)] hidden md:table-cell">
                      {PAYMENT_METHOD_LABELS[p.method]} · {PAYMENT_KIND_LABELS[p.kind]}
                    </td>
                    <td className="px-3 py-3 font-mono text-[12px] text-[var(--text-muted)] hidden sm:table-cell">{p.transactionRef}</td>
                    <td className="px-3 py-3 text-right tabular-nums font-semibold text-[var(--text-primary)]">{formatINR(p.amountPaise)}</td>
                    <td className="px-3 py-3">
                      <Badge tone={p.status === 'verified' ? 'success' : p.status === 'pending' ? 'warning' : 'danger'}>
                        {p.status.charAt(0).toUpperCase() + p.status.slice(1)}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-right">
                      {p.status === 'pending' ? (
                        <Button variant="secondary" size="sm" onClick={() => { verifyPayment(p.id); pushToast('Payment verified.'); }}>
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Verify
                        </Button>
                      ) : p.status === 'verified' ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            downloadPaymentReceiptPdf({
                              payment: p,
                              invoice: invMap.get(p.invoiceId),
                              client,
                              settings: state.settings,
                            });
                            pushToast('Receipt PDF downloaded.');
                          }}
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" /> Receipt
                        </Button>
                      ) : (
                        <span className="text-[12px] text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'addons' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] text-[var(--text-muted)]">
              Client-specific add-on rates override catalog defaults. Click Edit Client to update overrides.
            </p>
            <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Edit Overrides
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {addonServices.map((srv) => {
              const override = activePackage?.serviceRateOverrides?.[srv.id];
              const isOverridden = typeof override === 'number';
              return (
                <div key={srv.id} className="card-surface p-4 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-[14px] font-semibold text-[var(--text-primary)]">{srv.name}</p>
                      {isOverridden && <Badge tone="info" dot={false}>Custom Rate</Badge>}
                    </div>
                    <p className="mt-1 text-[12.5px] text-[var(--text-muted)]">{srv.description}</p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <p className="text-[15px] font-semibold text-[var(--text-primary)]">
                      {isOverridden
                        ? formatINR(override, { compact: true })
                        : srv.pricingMode === 'custom'
                          ? 'Custom'
                          : srv.pricingMode === 'starting_at'
                            ? `From ${formatINR(srv.defaultPricePaise, { compact: true })}`
                            : formatINR(srv.defaultPricePaise, { compact: true })}
                    </p>
                    <p className="text-[11.5px] text-[var(--text-muted)]">
                      {isOverridden
                        ? `Default: ${srv.pricingMode === 'custom' ? 'Custom' : formatINR(srv.defaultPricePaise, { compact: true })}`
                        : `per ${srv.unitLabel}`}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'portal' && (
        <ClientPortalAccessPanel client={client} clientVideos={clientVideos} />
      )}

      {tab === 'activity' && (
        clientActivity.length === 0 ? (
          <EmptyState
            icon={History}
            title="No activity yet"
            description="Edits, status changes, invoices, and payments for this client will be audited here."
          />
        ) : (
          <div className="card-surface divide-y divide-[var(--border-default)]">
            {clientActivity.map((log) => (
              <div key={log.id} className="flex items-start justify-between gap-3 px-5 py-3">
                <div>
                  <p className="text-[13px] text-[var(--text-primary)]">
                    <span className="font-medium">{log.action}</span>{' '}
                    <span className="text-[var(--text-secondary)]">· {log.entityLabel}</span>
                  </p>
                  <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">{log.details}</p>
                </div>
                <span className="text-[11.5px] text-[var(--text-muted)] tabular-nums whitespace-nowrap">
                  {formatRelativeTime(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )
      )}

      {/* Modals */}
      <EditClientModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        client={client}
        activePackage={activePackage}
      />
      <AddVideoModal
        open={addVideoOpen}
        onClose={() => setAddVideoOpen(false)}
        defaultClientId={client.id}
      />
      <CreateInvoiceModal
        open={createInvOpen}
        onClose={() => setCreateInvOpen(false)}
        defaultClientId={client.id}
      />
      <RecordPaymentModal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        defaultInvoiceId={payInvoiceId}
      />
      <ConfirmDialog
        open={Boolean(confirmStatus)}
        onClose={() => setConfirmStatus(null)}
        onConfirm={() => void handleConfirmStatus()}
        loading={statusBusy}
        variant={confirmStatus === 'archived' ? 'danger' : 'primary'}
        title={
          confirmStatus === 'archived'
            ? `Archive "${client.channelName}"?`
            : confirmStatus === 'paused'
              ? `Deactivate "${client.channelName}"?`
              : `Activate "${client.channelName}"?`
        }
        description={
          confirmStatus === 'archived'
            ? 'The client will be marked archived and excluded from active billing.'
            : confirmStatus === 'paused'
              ? 'The client will be marked inactive/paused until reactivated.'
              : 'The client will return to active status.'
        }
        confirmLabel={
          confirmStatus === 'archived'
            ? 'Archive Client'
            : confirmStatus === 'paused'
              ? 'Deactivate'
              : 'Activate'
        }
      />
      <ConfirmDialog
        open={mgmtConfirmOpen}
        onClose={() => setMgmtConfirmOpen(false)}
        onConfirm={() => void handleConfirmToggleMgmt()}
        loading={mgmtBusy}
        variant={hasManagement ? 'danger' : 'primary'}
        title={
          hasManagement
            ? `Remove Channel Management from "${client.channelName}"?`
            : `Add Channel Management to "${client.channelName}"?`
        }
        description={
          hasManagement
            ? 'The previous package version will be archived safely. Future invoices will include video editing only until you add Channel Management back.'
            : `The previous package version will be archived safely. Channel Management (${formatINR(catalogMgmtFeePaise, { compact: true })}/month) will be added to the active plan.`
        }
        confirmLabel={hasManagement ? 'Remove Management' : 'Add Management'}
      />
    </div>
  );
}
