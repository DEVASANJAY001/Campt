import { Link } from 'react-router-dom';
import { ArrowRight, Tv, Bell } from 'lucide-react';
import {
  VectorUploadTape,
  VectorApproveCheck,
  VectorScheduleCal,
  VectorInvoiceRupee,
} from '../../components/brand/StudioIcons';
import { useClientPortal } from '../../store/clientPortalStore';
import { useAuthRole } from '../../store/authRoleStore';
import { getEffectiveInvoiceStatus } from '../../store/selectors';
import { formatINR } from '../../lib/money';
import { currentMonthKey, formatDateIN, formatRelativeTime } from '../../lib/dates';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { PageSkeleton } from '../../components/ui/Skeleton';
import { PackageBreakdownCard } from '../../components/billing/PackageBreakdownCard';
import { ChannelSwitcherBar } from '../../components/portal/ChannelSwitcherBar';
import { VIDEO_STATUS_META } from '../../types/domain';

function getTimeOfDayGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function PortalDashboardPage() {
  const { client, activePackage, videos, invoices, notifications, channelsSummary, loading, error } = useClientPortal();
  const { clientId, setActiveClientId } = useAuthRole();
  const monthKey = currentMonthKey();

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

  const receivedThisMonth = videos.filter((v) => v.receivedDate.startsWith(monthKey)).length;
  const editingCount = videos.filter((v) => v.status === 'editing' || v.status === 'revision_requested').length;
  const awaitingCount = videos.filter((v) => v.status === 'awaiting_approval').length;
  const approvedCount = videos.filter((v) => v.status === 'approved').length;
  const scheduledVideos = videos
    .filter((v) => v.status === 'scheduled' && v.scheduledPublishDate)
    .sort((a, b) => (a.scheduledPublishDate || '').localeCompare(b.scheduledPublishDate || ''));
  const publishedCount = videos.filter((v) => v.status === 'published').length;

  const openInvoices = invoices.filter((i) => {
    const eff = getEffectiveInvoiceStatus(i);
    return eff !== 'paid' && eff !== 'cancelled' && i.balancePaise > 0;
  });
  const outstandingPaise = openInvoices.reduce((sum, i) => sum + i.balancePaise, 0);

  const clientName = client?.name || 'Creator';
  const greeting = getTimeOfDayGreeting();

  const pipelineStages = [
    {
      label: 'Received',
      val: String(receivedThisMonth),
      sub: activePackage ? `/${activePackage.monthlyVideoTarget}` : '',
      to: '/portal/videos',
      dotColor: 'var(--status-neutral-dot)',
      highlight: false,
    },
    {
      label: 'Editing',
      val: String(editingCount),
      sub: '',
      to: '/portal/videos',
      dotColor: 'var(--accent-primary)',
      highlight: false,
    },
    {
      label: 'Approval',
      val: String(awaitingCount),
      sub: '',
      to: '/portal/approvals',
      dotColor: 'var(--status-warning-dot)',
      highlight: awaitingCount > 0,
    },
    {
      label: 'Approved',
      val: String(approvedCount),
      sub: '',
      to: '/portal/videos',
      dotColor: 'var(--status-info-dot)',
      highlight: false,
    },
    {
      label: 'Scheduled',
      val: String(scheduledVideos.length),
      sub: '',
      to: '/portal/calendar',
      dotColor: 'var(--accent-secondary)',
      highlight: false,
    },
    {
      label: 'Published',
      val: String(publishedCount),
      sub: '',
      to: '/portal/published',
      dotColor: 'var(--status-success-dot)',
      highlight: false,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Compact Multi-Channel Dropdown Switcher & Combined Totals (2+ channels only) */}
      <ChannelSwitcherBar
        channels={channelsSummary}
        activeClientId={clientId}
        onSelect={setActiveClientId}
      />

      {/* Crisp Humanized Creator Greeting */}
      <section aria-label="Creator welcome" className="card-warm p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            {client?.channelName && (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1 text-[12px] font-medium text-[var(--text-secondary)] shadow-2xs max-w-full">
                <Tv className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" strokeWidth={1.85} aria-hidden="true" />
                <span className="truncate">{client.channelName}</span>
              </div>
            )}
            <h2 className="font-display text-[22px] sm:text-[26px] font-semibold tracking-[-0.02em] text-[var(--text-primary)] leading-tight">
              {greeting}, {clientName}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap gap-2.5 shrink-0">
            <Link to="/portal/submit">
              <Button variant="primary" size="md" className="w-full lg:w-auto h-10 justify-center">
                <VectorUploadTape className="h-4 w-4" />
                Submit Footage
              </Button>
            </Link>
            <Link to="/portal/approvals">
              <Button variant="secondary" size="md" className="w-full lg:w-auto h-10 justify-center">
                <VectorApproveCheck className="h-4 w-4 text-[var(--accent-primary)]" />
                Review ({awaitingCount})
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Sleek 1-Line Review Strip when edits await review */}
      {awaitingCount > 0 && (
        <Link
          to="/portal/approvals"
          className="group flex items-center justify-between gap-3 rounded-[12px] border border-[var(--accent-primary)]/30 bg-[var(--accent-soft)]/75 px-4 py-2.5 sm:px-5 transition-colors hover:border-[var(--accent-primary)]/55 hover:bg-[var(--accent-soft)]"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <VectorApproveCheck className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
            <p className="truncate text-[13px] sm:text-[13.5px] font-semibold text-[var(--accent-soft-text)]">
              {awaitingCount} {awaitingCount === 1 ? 'edit' : 'edits'} waiting for your review
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-[12.5px] sm:text-[13px] font-semibold text-[var(--accent-primary)] shrink-0 whitespace-nowrap">
            Review now
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </Link>
      )}

      {/* 6-Stage Video Pipeline Grid */}
      <section aria-label="Video pipeline summary" className="card-surface overflow-hidden">
        <div className="border-b border-[var(--border-default)] px-4 py-2.5 sm:px-5 flex items-center justify-between">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
            Video Pipeline
          </h3>
          <Link to="/portal/videos" className="text-[12px] font-medium text-[var(--accent-primary)] hover:underline inline-flex items-center gap-1">
            All videos <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
        <div className="grid grid-cols-3 lg:grid-cols-6">
          {pipelineStages.map((item, idx) => (
            <Link
              key={item.label}
              to={item.to}
              className={`px-3.5 py-3.5 sm:px-4 sm:py-4 transition-colors hover:bg-[var(--bg-warm-tint)]/75 active:bg-[var(--bg-subtle)] border-[var(--border-default)] ${
                idx % 3 !== 0 ? 'border-l' : ''
              } ${idx >= 3 ? 'border-t lg:border-t-0' : ''} ${
                idx >= 3 ? 'lg:border-l' : ''
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.dotColor }}
                  aria-hidden="true"
                />
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)] truncate">
                  {item.label}
                </p>
              </div>
              <p
                className={`mt-1.5 text-[21px] sm:text-[23px] font-semibold tabular-nums leading-tight ${
                  item.highlight ? 'text-[var(--accent-primary)]' : 'text-[var(--text-primary)]'
                }`}
              >
                {item.val}
                {item.sub && (
                  <span className="text-[13px] font-normal text-[var(--text-muted)]">{item.sub}</span>
                )}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Balance & Next Upload Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <Link
          to="/portal/invoices"
          className="card-surface card-interactive p-3.5 sm:p-5 flex flex-col justify-between gap-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-[10.5px] sm:text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Outstanding Balance
            </p>
            <span className="hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--accent-soft)] text-[var(--accent-primary)]">
              <VectorInvoiceRupee className="h-4 w-4" />
            </span>
          </div>
          <div>
            <p className="text-[18px] sm:text-[24px] font-semibold tabular-nums text-[var(--text-primary)] leading-tight">
              {formatINR(outstandingPaise, { compact: true })}
            </p>
            <p className={`mt-1 text-[11.5px] font-medium ${openInvoices.length > 0 ? 'text-[var(--status-warning-text)]' : 'text-[var(--status-success-text)]'}`}>
              {openInvoices.length > 0 ? `${openInvoices.length} unpaid invoice${openInvoices.length === 1 ? '' : 's'}` : 'All invoices settled'}
            </p>
          </div>
        </Link>

        <Link
          to="/portal/calendar"
          className="card-surface card-interactive p-3.5 sm:p-5 flex flex-col justify-between gap-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-[10.5px] sm:text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Next Upload
            </p>
            <span className="hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--status-info-bg)] text-[var(--accent-secondary)]">
              <VectorScheduleCal className="h-4 w-4" />
            </span>
          </div>
          <div className="min-w-0">
            {scheduledVideos[0] ? (
              <>
                <p className="text-[18px] sm:text-[22px] font-semibold tabular-nums text-[var(--text-primary)] leading-tight truncate">
                  {formatDateIN(scheduledVideos[0].scheduledPublishDate).replace(/\s\d{4}$/, '')}
                </p>
                <p className="mt-1 text-[11.5px] text-[var(--text-muted)] truncate">
                  {scheduledVideos[0].scheduledTime ? `${scheduledVideos[0].scheduledTime} IST · ` : ''}
                  {scheduledVideos[0].title}
                </p>
              </>
            ) : (
              <>
                <p className="text-[17px] sm:text-[20px] font-semibold text-[var(--text-primary)] leading-tight">—</p>
                <p className="mt-1 text-[11.5px] text-[var(--text-muted)]">No upload scheduled yet</p>
              </>
            )}
          </div>
        </Link>
      </div>

      {/* Clear Monthly Plan & Live Video-Count Charge Breakdown */}
      <PackageBreakdownCard
        activePackage={activePackage}
        videos={videos}
        monthKey={monthKey}
        readOnly
      />

      {/* Upcoming + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="card-surface overflow-hidden">
          <div className="border-b border-[var(--border-default)] bg-[var(--bg-warm-tint)]/55 px-4 py-3.5 sm:px-5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <VectorScheduleCal className="h-4 w-4 text-[var(--accent-secondary)]" />
              <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">Upcoming Publishing Dates</h3>
            </div>
            <Link to="/portal/calendar" className="text-[12.5px] font-medium text-[var(--accent-primary)] inline-flex items-center gap-1 hover:underline">
              See all <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          {scheduledVideos.length === 0 ? (
            <p className="px-5 py-8 text-center text-[13px] text-[var(--text-muted)]">
              No scheduled uploads yet.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border-default)]">
              {scheduledVideos.slice(0, 5).map((v) => (
                <li key={v.id} className="px-4 sm:px-5 py-3 flex items-center justify-between gap-2.5 text-[13px] transition-colors hover:bg-[var(--bg-hover)]">
                  <Link to={`/portal/videos/${v.id}`} className="font-medium text-[var(--text-primary)] truncate hover:text-[var(--accent-primary)] hover:underline">
                    {v.title}
                  </Link>
                  <Badge tone={VIDEO_STATUS_META[v.status].tone} dot={false}>
                    {formatDateIN(v.scheduledPublishDate)}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card-surface overflow-hidden">
          <div className="border-b border-[var(--border-default)] bg-[var(--bg-warm-tint)]/55 px-4 py-3.5 sm:px-5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.75} aria-hidden="true" />
              <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">Recent Studio Activity</h3>
            </div>
            <Link to="/portal/notifications" className="text-[12.5px] font-medium text-[var(--accent-primary)] inline-flex items-center gap-1 hover:underline">
              Notifications <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          {notifications.length === 0 ? (
            <p className="px-5 py-8 text-center text-[13px] text-[var(--text-muted)]">
              No recent studio updates.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border-default)]">
              {notifications.slice(0, 5).map((n) => (
                <li key={n.id} className="px-4 sm:px-5 py-3 flex items-start justify-between gap-3 text-[13px]">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {!n.isRead && (
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--accent-primary)]" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <p className="font-medium text-[var(--text-primary)] leading-snug">{n.title}</p>
                      <p className="mt-0.5 text-[12px] text-[var(--text-muted)] leading-relaxed">{n.message}</p>
                    </div>
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)] tabular-nums whitespace-nowrap shrink-0">
                    {formatRelativeTime(n.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
