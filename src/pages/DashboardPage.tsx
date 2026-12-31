import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { Copy, Check, RefreshCw } from 'lucide-react';
import { getFirebaseServices, isFirebaseConfigured } from '../lib/firebase';
import { useToast } from '../components/ui/Toast';
import {
  Clock,
  AlertCircle,
  Clapperboard,
  CheckSquare,
  CheckCircle2,
  UserPlus,
  Video as VideoIcon,
  FilePlus2,
  CreditCard,
  FlaskConical,
  ArrowRight,
  type LucideIcon,
} from 'lucide-react';
import {
  VectorClientsGroup,
  VectorFilmCut,
  VectorInvoiceRupee,
  VectorScheduleCal,
} from '../components/brand/StudioIcons';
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

  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const adminName = state.settings.adminName?.trim() || 'Studio Admin';

  return (
    <div className="space-y-6">
      {/* Sync Error Notice (Real Firestore mode) */}
      {syncStatus === 'error' && (
        <div
          role="alert"
          className="rounded-[12px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] px-4 py-3 text-[12.5px] text-[var(--status-danger-text)] space-y-2.5"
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
            <div className="rounded-[8px] border border-current/20 bg-[var(--bg-surface)]/85 px-3 py-2 text-[var(--text-primary)] space-y-1.5">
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
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#d97706]/30 bg-[var(--status-warning-bg)] px-4 py-2.5 text-[12.5px] text-[var(--status-warning-text)]">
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

      {/* Studio Greeting Banner + Attention Chips + Quick Actions */}
      <section aria-label="Studio greeting and quick actions" className="card-warm p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5 min-w-0">
            <div className="space-y-0.5">
              <h2 className="font-display text-[22px] sm:text-[24px] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-tight">
                {timeGreeting}, {adminName}
              </h2>
              <p className="text-[13px] font-medium text-[var(--text-muted)]">
                {formatMonthLabel(monthKey)} · Overview
              </p>
            </div>

            {/* Compact Clickable Attention Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => navigate('/videos?status=awaiting_approval')}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-medium transition-all duration-150 hover:-translate-y-[1px] ${
                  metrics.videosAwaitingApproval > 0
                    ? 'border-[#d97706]/35 bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{
                    backgroundColor:
                      metrics.videosAwaitingApproval > 0 ? 'var(--status-warning-dot)' : 'var(--status-neutral-dot)',
                  }}
                  aria-hidden="true"
                />
                <span className="tabular-nums font-semibold">{metrics.videosAwaitingApproval}</span>
                <span>awaiting approval</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/invoices')}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-medium transition-all duration-150 hover:-translate-y-[1px] ${
                  metrics.overdueInvoicesCount > 0
                    ? 'border-[#dc2626]/35 bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{
                    backgroundColor:
                      metrics.overdueInvoicesCount > 0 ? 'var(--status-danger-dot)' : 'var(--status-success-dot)',
                  }}
                  aria-hidden="true"
                />
                <span className="tabular-nums font-semibold">{metrics.overdueInvoicesCount}</span>
                <span>overdue</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/videos?status=editing')}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-medium transition-all duration-150 hover:-translate-y-[1px] ${
                  metrics.videosEditing > 0
                    ? 'border-[#0d9488]/30 bg-[var(--status-info-bg)] text-[var(--status-info-text)]'
                    : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{
                    backgroundColor:
                      metrics.videosEditing > 0 ? 'var(--status-info-dot)' : 'var(--status-neutral-dot)',
                  }}
                  aria-hidden="true"
                />
                <span className="tabular-nums font-semibold">{metrics.videosEditing}</span>
                <span>editing</span>
              </button>
            </div>
          </div>

          {/* Quick Actions Toolbar */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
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
      </section>

      {/* Primary KPI Grid (4 Financial & Client metrics) */}
      <section aria-labelledby="kpi-section-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3
            id="kpi-section-heading"
            className="text-[12px] font-semibold uppercase tracking-[0.07em] text-[var(--text-muted)]"
          >
            Financial &amp; Client Pulse
          </h3>
          <span className="text-[12px] text-[var(--text-muted)]">
            {formatMonthLabel(monthKey)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiCard
            label="Total Monthly Revenue"
            value={formatINR(metrics.monthlyCollectedPaise, { compact: true })}
            subtext={`${formatINR(metrics.monthlyBilledPaise, { compact: true })} billed (excl. drafts)`}
            icon={VectorInvoiceRupee as unknown as LucideIcon}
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
            icon={VectorClientsGroup as unknown as LucideIcon}
            onClick={() => navigate('/clients')}
          />
        </div>
      </section>

      {/* Production Pipeline Bento Strip (5 Video Pipeline metrics) */}
      <section aria-labelledby="pipeline-section-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3
            id="pipeline-section-heading"
            className="text-[12px] font-semibold uppercase tracking-[0.07em] text-[var(--text-muted)]"
          >
            Production Pipeline
          </h3>
          <button
            type="button"
            onClick={() => navigate('/videos')}
            className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] transition-colors"
          >
            Open Board
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="card-surface grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 overflow-hidden">
          {[
            {
              label: 'Received This Month',
              value: metrics.videosReceivedThisMonth,
              icon: VectorFilmCut,
              to: '/videos?status=received',
              dotColor: 'var(--status-neutral-dot)',
            },
            {
              label: 'Currently Editing',
              value: metrics.videosEditing,
              icon: Clapperboard,
              to: '/videos?status=editing',
              dotColor: 'var(--status-info-dot)',
            },
            {
              label: 'Awaiting Approval',
              value: metrics.videosAwaitingApproval,
              icon: CheckSquare,
              to: '/videos?status=awaiting_approval',
              dotColor: 'var(--status-warning-dot)',
            },
            {
              label: 'Scheduled Upcoming',
              value: metrics.upcomingScheduled,
              icon: VectorScheduleCal,
              to: '/calendar',
              dotColor: 'var(--accent-primary)',
            },
            {
              label: 'Published',
              value: metrics.videosPublished,
              icon: CheckCircle2,
              to: '/videos?status=published',
              dotColor: 'var(--status-success-dot)',
            },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => navigate(item.to)}
                className={`flex items-center justify-between gap-2.5 px-4 py-3.5 text-left hover:bg-[var(--bg-warm-tint)]/75 active:bg-[var(--bg-subtle)]/70 transition-all duration-150 group border-[var(--border-default)] ${
                  idx % 2 !== 0 ? 'border-l sm:border-l-0' : ''
                } ${idx >= 2 ? 'border-t sm:border-t-0' : ''} ${
                  idx % 3 !== 0 ? 'sm:border-l lg:border-l-0' : ''
                } ${idx >= 3 ? 'sm:border-t lg:border-t-0' : ''} ${
                  idx > 0 ? 'lg:border-l' : ''
                } ${idx === 4 ? 'col-span-2 sm:col-span-1' : ''}`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.dotColor }}
                      aria-hidden="true"
                    />
                    <p className="text-[11.5px] font-medium text-[var(--text-muted)] truncate group-hover:text-[var(--text-secondary)] transition-colors">
                      {item.label}
                    </p>
                  </div>
                  <p className="mt-1 text-[21px] font-semibold text-[var(--text-primary)] tabular-nums leading-tight">
                    {item.value}
                  </p>
                </div>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/70 text-[var(--text-muted)] group-hover:border-[var(--accent-primary)]/25 group-hover:bg-[var(--accent-soft)] group-hover:text-[var(--accent-primary)] transition-colors">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Charts Row */}
      <section aria-labelledby="trends-section-heading" className="space-y-3">
        <h3
          id="trends-section-heading"
          className="text-[12px] font-semibold uppercase tracking-[0.07em] text-[var(--text-muted)]"
        >
          Revenue &amp; Output Trends
        </h3>
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7">
            <RevenueChart data={revenueSeries} />
          </div>
          <div className="xl:col-span-5">
            <ProductionChart data={productionSeries} />
          </div>
        </div>
      </section>

      {/* Operational Lists */}
      <section aria-labelledby="operations-section-heading" className="space-y-3">
        <h3
          id="operations-section-heading"
          className="text-[12px] font-semibold uppercase tracking-[0.07em] text-[var(--text-muted)]"
        >
          Operational Queues
        </h3>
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
      </section>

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
