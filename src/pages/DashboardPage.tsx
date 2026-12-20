import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { Copy, Check, RefreshCw } from 'lucide-react';
import { getFirebaseServices, isFirebaseConfigured } from '../lib/firebase';
import { useToast } from '../components/ui/Toast';
import {
  Users,
  IndianRupee,
  Clock,
  AlertCircle,
  Film,
  Clapperboard,
  CheckSquare,
  CalendarClock,
  CheckCircle2,
  UserPlus,
  Video as VideoIcon,
  FilePlus2,
  CreditCard,
  FlaskConical,
} from 'lucide-react';
import { useDataStore } from '../store/dataStore';
import {
  selectClientMap,
  selectDashboardMetrics,
  selectMonthlyRevenueSeries,
  selectProductionBreakdown,
  selectRecentInvoices,
  selectUpcomingDeadlines,
} from '../store/selectors';
import { formatINR } from '../lib/money';
import { currentMonthKey, formatMonthLabel } from '../lib/dates';
import { Button } from '../components/ui/Button';
import { KpiCard } from '../components/dashboard/KpiCard';
import { RevenueChart } from '../components/dashboard/RevenueChart';
import { ProductionChart } from '../components/dashboard/ProductionChart';
import { UpcomingDeadlines } from '../components/dashboard/UpcomingDeadlines';
import { RecentInvoices } from '../components/dashboard/RecentInvoices';
import { ActivityFeed } from '../components/dashboard/ActivityFeed';
import { AddClientModal } from '../components/modals/AddClientModal';
import { AddVideoModal } from '../components/modals/AddVideoModal';
import { CreateInvoiceModal } from '../components/modals/CreateInvoiceModal';
import { RecordPaymentModal } from '../components/modals/RecordPaymentModal';

export function DashboardPage() {
  const { state, syncStatus, syncError } = useDataStore();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [adminDiag, setAdminDiag] = useState<{ uid: string; email: string; detail: string } | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);

  useEffect(() => {
    if (syncStatus !== 'error' || !isFirebaseConfigured) {
      setAdminDiag(null);
      return;
    }
    const { auth, db } = getFirebaseServices();
    const user = auth?.currentUser;
    if (!user || !db) return;

    void getDoc(doc(db, 'users', user.uid))
      .then((snap) => {
        if (!snap.exists()) {
          setAdminDiag({
            uid: user.uid,
            email: user.email || '',
            detail: `Document "users/${user.uid}" does not exist yet in Firestore.`,
          });
        } else {
          const role = snap.data()?.role;
          if (role !== 'admin') {
            setAdminDiag({
              uid: user.uid,
              email: user.email || '',
              detail: `Document "users/${user.uid}" has role "${String(role ?? 'missing')}" — it must be "admin".`,
            });
          } else {
            setAdminDiag({
              uid: user.uid,
              email: user.email || '',
              detail: `Admin role is set on "users/${user.uid}", so make sure the updated firestore.rules are published on campt-f8f11.`,
            });
          }
        }
      })
      .catch(() => {
        setAdminDiag({
          uid: user.uid,
          email: user.email || '',
          detail: 'Could not read users/{uid} yet — publish the updated firestore.rules AND create users/{uid} with role = "admin".',
        });
      });
  }, [syncStatus]);

  const copyUid = async (uid: string) => {
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedUid(true);
      pushToast('Copied your Admin UID to clipboard.');
      window.setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      pushToast('Select and copy the UID manually.', 'info');
    }
  };

  const [addClientOpen, setAddClientOpen] = useState(false);
  const [addVideoOpen, setAddVideoOpen] = useState(false);
  const [createInvoiceOpen, setCreateInvoiceOpen] = useState(false);
  const [payInvoiceId, setPayInvoiceId] = useState<string | undefined>(undefined);
  const [recordPayOpen, setRecordPayOpen] = useState(false);

  const monthKey = currentMonthKey();
  const metrics = selectDashboardMetrics(state, monthKey);
  const revenueSeries = selectMonthlyRevenueSeries(state, 6);
  const productionSeries = selectProductionBreakdown(state);
  const clientMap = selectClientMap(state);
  const upcomingDeadlines = selectUpcomingDeadlines(state, 6);
  const recentInvoices = selectRecentInvoices(state, 6);

  const openPaymentFor = (invoiceId?: string) => {
    setPayInvoiceId(invoiceId);
    setRecordPayOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Sync Error Notice (Real Firestore mode) */}
      {syncStatus === 'error' && (
        <div
          role="alert"
          className="rounded-[9px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] px-4 py-3 text-[12.5px] text-[var(--status-danger-text)] space-y-2.5"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="flex items-start gap-2 font-medium">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong>Cloud Firestore sync error:</strong>{' '}
                {syncError || 'Missing or insufficient permissions.'}
              </span>
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1 rounded-[6px] border border-current/25 px-2.5 py-1 text-[11.5px] font-semibold hover:bg-black/5"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                Retry
              </button>
              <button
                type="button"
                onClick={() => navigate('/settings')}
                className="font-semibold underline underline-offset-2 hover:opacity-80"
              >
                Settings
              </button>
            </div>
          </div>

          {adminDiag && (
            <div className="rounded-[7px] border border-current/20 bg-[var(--bg-surface)]/80 px-3 py-2 text-[var(--text-primary)] space-y-1.5">
              <p className="font-medium text-[12px]">{adminDiag.detail}</p>
              <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                <span className="text-[var(--text-muted)]">Your UID:</span>
                <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono select-all">
                  {adminDiag.uid}
                </code>
                <button
                  type="button"
                  onClick={() => void copyUid(adminDiag.uid)}
                  className="inline-flex items-center gap-1 rounded border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11.5px] font-medium hover:bg-[var(--bg-subtle)]"
                >
                  {copiedUid ? <Check className="h-3 w-3 text-[#16a34a]" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
                  {copiedUid ? 'Copied' : 'Copy UID'}
                </button>
              </div>
              <p className="text-[11.5px] text-[var(--text-muted)]">
                In <strong>Firebase Console → campt-f8f11 → Firestore Database → Data</strong>, create collection{' '}
                <code>users</code>, Document ID <code>{adminDiag.uid}</code>, field <code>role</code> (string) ={' '}
                <code>admin</code>, and ensure <strong>Rules</strong> are published.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Subtle Demo Mode Notice (Offline / unconfigured only) */}
      {syncStatus === 'demo' && state.isDemoMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[9px] border border-[#d97706]/30 bg-[var(--status-warning-bg)] px-4 py-2.5 text-[12.5px] text-[var(--status-warning-text)]">
          <p className="flex items-center gap-2 font-medium">
            <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Viewing <strong>Demo Mode</strong> sample data stored locally in your browser. Changes persist across reloads.
            </span>
          </p>
          <button
            type="button"
            onClick={() => navigate('/settings')}
            className="font-semibold underline underline-offset-2 hover:opacity-80"
          >
            Manage in Settings
          </button>
        </div>
      )}

      {/* Header + Quick Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[13px] text-[var(--text-muted)]">
            Studio overview for <span className="font-medium text-[var(--text-secondary)]">{formatMonthLabel(monthKey)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setAddClientOpen(true)}>
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Client
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setAddVideoOpen(true)}>
            <VideoIcon className="h-3.5 w-3.5" aria-hidden="true" />
            Add Video
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setCreateInvoiceOpen(true)}>
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            Create Invoice
          </Button>
          <Button variant="primary" size="sm" onClick={() => openPaymentFor(undefined)}>
            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
            Record Payment
          </Button>
        </div>
      </div>

      {/* Primary KPI Grid (4 Financial & Client metrics) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Total Monthly Revenue"
          value={formatINR(metrics.monthlyCollectedPaise, { compact: true })}
          subtext={`${formatINR(metrics.monthlyBilledPaise, { compact: true })} billed (excl. drafts)`}
          icon={IndianRupee}
          tone="success"
          onClick={() => navigate('/payments')}
        />
        <KpiCard
          label="Pending Payments"
          value={formatINR(metrics.pendingPaymentsPaise, { compact: true })}
          subtext={`${metrics.draftInvoicesCount} draft invoice${metrics.draftInvoicesCount === 1 ? '' : 's'} awaiting review`}
          icon={Clock}
          tone={metrics.pendingPaymentsPaise > 0 ? 'warning' : 'default'}
          onClick={() => navigate('/invoices')}
        />
        <KpiCard
          label="Overdue Invoices"
          value={String(metrics.overdueInvoicesCount)}
          subtext={
            metrics.overdueInvoicesCount > 0
              ? `${formatINR(metrics.overdueAmountPaise, { compact: true })} past due date`
              : 'No overdue invoices'
          }
          icon={AlertCircle}
          tone={metrics.overdueInvoicesCount > 0 ? 'danger' : 'default'}
          onClick={() => navigate('/invoices')}
        />
        <KpiCard
          label="Active Clients"
          value={String(metrics.activeClients)}
          subtext={`${state.clients.length} total accounts configured`}
          icon={Users}
          onClick={() => navigate('/clients')}
        />
      </div>

      {/* Compact Production Strip (5 Video Pipeline metrics) */}
      <div className="card-surface grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-default)]">
        {[
          { label: 'Received This Month', value: metrics.videosReceivedThisMonth, icon: Film, to: '/videos?status=received' },
          { label: 'Currently Editing', value: metrics.videosEditing, icon: Clapperboard, to: '/videos?status=editing' },
          { label: 'Awaiting Approval', value: metrics.videosAwaitingApproval, icon: CheckSquare, to: '/videos?status=awaiting_approval' },
          { label: 'Scheduled Upcoming', value: metrics.upcomingScheduled, icon: CalendarClock, to: '/calendar' },
          { label: 'Published', value: metrics.videosPublished, icon: CheckCircle2, to: '/videos?status=published' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => navigate(item.to)}
              className="flex items-center justify-between gap-2 px-4 py-3.5 text-left hover:bg-[var(--bg-hover)] transition-colors first:rounded-t-[10px] sm:first:rounded-l-[10px] sm:first:rounded-tr-none last:rounded-b-[10px] lg:last:rounded-r-[10px] lg:last:rounded-bl-none"
            >
              <div className="min-w-0">
                <p className="text-[11.5px] font-medium text-[var(--text-muted)] truncate">{item.label}</p>
                <p className="mt-0.5 text-[20px] font-semibold text-[var(--text-primary)] tabular-nums leading-tight">
                  {item.value}
                </p>
              </div>
              <Icon className="h-4.5 w-4.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            </button>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7">
          <RevenueChart data={revenueSeries} />
        </div>
        <div className="xl:col-span-5">
          <ProductionChart data={productionSeries} />
        </div>
      </div>

      {/* Operational Lists */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 space-y-5">
          <RecentInvoices
            invoices={recentInvoices}
            clientMap={clientMap}
            onPayInvoice={(id) => openPaymentFor(id)}
          />
          <UpcomingDeadlines videos={upcomingDeadlines} clientMap={clientMap} />
        </div>
        <div className="xl:col-span-5">
          <ActivityFeed logs={state.activityLogs} />
        </div>
      </div>

      {/* Quick Action Modals */}
      <AddClientModal open={addClientOpen} onClose={() => setAddClientOpen(false)} />
      <AddVideoModal open={addVideoOpen} onClose={() => setAddVideoOpen(false)} />
      <CreateInvoiceModal open={createInvoiceOpen} onClose={() => setCreateInvoiceOpen(false)} />
      <RecordPaymentModal
        open={recordPayOpen}
        onClose={() => setRecordPayOpen(false)}
        defaultInvoiceId={payInvoiceId}
      />
    </div>
  );
}
