import { Link } from 'react-router-dom';
import { UploadCloud, CheckSquare, FileText, CalendarDays, ArrowRight, Layers } from 'lucide-react';
import { useClientPortal } from '../../store/clientPortalStore';
import { useAuthRole } from '../../store/authRoleStore';
import { getEffectiveInvoiceStatus } from '../../store/selectors';
import { formatINR } from '../../lib/money';
import { currentMonthKey, formatDateIN, formatRelativeTime } from '../../lib/dates';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { PackageBreakdownCard } from '../../components/billing/PackageBreakdownCard';
import { VIDEO_STATUS_META } from '../../types/domain';

export function PortalDashboardPage() {
  const { client, activePackage, videos, invoices, notifications, channelsSummary, loading, error } = useClientPortal();
  const { clientId, setActiveClientId } = useAuthRole();
  const monthKey = currentMonthKey();

  if (loading) {
    return <p className="py-12 text-center text-[13.5px] text-[var(--text-muted)]">Loading your workspace...</p>;
  }
  if (error) {
    return (
      <div role="alert" className="rounded-[9px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] p-4 text-[13px] text-[var(--status-danger-text)]">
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

  const totalPendingAllChannels = channelsSummary.reduce((s, c) => s + c.pendingApprovals, 0);
  const totalDueAllChannels = channelsSummary.reduce((s, c) => s + c.outstandingPaise, 0);

  return (
    <div className="space-y-6">
      {/* Bonus: Combined Multi-Channel Overview Strip (only shown for 2+ linked channels) */}
      {channelsSummary.length > 1 && (
        <section
          aria-label="All channels overview"
          className="card-surface p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.7} aria-hidden="true" />
              <h3 className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                All Channels ({channelsSummary.length})
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[12px]">
              <Badge tone={totalPendingAllChannels > 0 ? 'warning' : 'neutral'} dot={false}>
                {totalPendingAllChannels} pending approval{totalPendingAllChannels === 1 ? '' : 's'}
              </Badge>
              <Badge tone={totalDueAllChannels > 0 ? 'info' : 'success'} dot={false}>
                Total unpaid: {formatINR(totalDueAllChannels, { compact: true })}
              </Badge>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {channelsSummary.map((ch) => {
              const isCurrent = ch.clientId === clientId;
              return (
                <button
                  key={ch.clientId}
                  type="button"
                  onClick={() => setActiveClientId(ch.clientId)}
                  className={`rounded-[9px] border px-3.5 py-2.5 text-left transition-colors ${
                    isCurrent
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]/60'
                      : 'border-[var(--border-default)] bg-[var(--bg-subtle)]/35 hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
                      {ch.channelName}
                    </p>
                    {isCurrent && (
                      <span className="shrink-0 text-[10.5px] font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
                        Viewing
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11.5px] text-[var(--text-muted)] tabular-nums">
                    {ch.pendingApprovals} to approve · {formatINR(ch.outstandingPaise, { compact: true })} due
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Welcome Banner */}
      <div className="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-[19px] font-semibold text-[var(--text-primary)]">
            Welcome back, {client?.name || 'Creator'}
          </h2>
          <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">
            {client?.channelName}
            {activePackage
              ? ` · Package: ${activePackage.monthlyVideoTarget} videos/month (${formatINR(activePackage.editingRatePaise, { compact: true })}/video + ${formatINR(activePackage.channelManagementFeePaise, { compact: true })} management)`
              : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/portal/submit">
            <Button variant="primary" size="sm">
              <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
              Submit Footage
            </Button>
          </Link>
          {awaitingCount > 0 && (
            <Link to="/portal/approvals">
              <Button variant="secondary" size="sm">
                <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                Review ({awaitingCount})
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Clear Monthly Plan & Live Video-Count Charge Breakdown */}
      <PackageBreakdownCard
        activePackage={activePackage}
        videos={videos}
        monthKey={monthKey}
        readOnly
      />

      {/* Real Video Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Received (Month)', val: activePackage ? `${receivedThisMonth}/${activePackage.monthlyVideoTarget}` : String(receivedThisMonth) },
          { label: 'Editing', val: String(editingCount) },
          { label: 'Awaiting Approval', val: String(awaitingCount) },
          { label: 'Approved', val: String(approvedCount) },
          { label: 'Scheduled', val: String(scheduledVideos.length) },
          { label: 'Published', val: String(publishedCount) },
        ].map((item) => (
          <div key={item.label} className="card-surface p-4">
            <p className="text-[11.5px] font-medium text-[var(--text-muted)]">{item.label}</p>
            <p className="mt-1 text-[22px] font-semibold tabular-nums text-[var(--text-primary)]">{item.val}</p>
          </div>
        ))}
      </div>

      {/* Billing Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card-surface p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-[12.5px] font-medium text-[var(--text-muted)]">Outstanding Balance</p>
            <p className="mt-1 text-[24px] font-semibold tabular-nums text-[var(--text-primary)]">
              {formatINR(outstandingPaise)}
            </p>
            <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
              {openInvoices.length} pending {openInvoices.length === 1 ? 'invoice' : 'invoices'}
            </p>
          </div>
          <Link to="/portal/invoices">
            <Button variant="secondary" size="sm">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              View Invoices
            </Button>
          </Link>
        </div>

        <div className="card-surface p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-[12.5px] font-medium text-[var(--text-muted)]">Next Scheduled Upload</p>
            {scheduledVideos[0] ? (
              <>
                <p className="mt-1 text-[15px] font-semibold text-[var(--text-primary)] line-clamp-1">
                  {scheduledVideos[0].title}
                </p>
                <p className="mt-0.5 text-[12.5px] text-[var(--text-muted)] tabular-nums">
                  {formatDateIN(scheduledVideos[0].scheduledPublishDate)}
                  {scheduledVideos[0].scheduledTime ? ` at ${scheduledVideos[0].scheduledTime}` : ''}
                </p>
              </>
            ) : (
              <p className="mt-1 text-[14px] text-[var(--text-muted)]">No uploads scheduled yet</p>
            )}
          </div>
          <Link to="/portal/calendar">
            <Button variant="secondary" size="sm">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              Calendar
            </Button>
          </Link>
        </div>
      </div>

      {/* Upcoming + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="card-surface overflow-hidden">
          <div className="border-b border-[var(--border-default)] px-5 py-3.5 flex items-center justify-between">
            <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">Upcoming Publishing Dates</h3>
            <Link to="/portal/calendar" className="text-[12.5px] font-medium text-[var(--accent-primary)] inline-flex items-center gap-1 hover:underline">
              See all <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          {scheduledVideos.length === 0 ? (
            <p className="px-5 py-8 text-center text-[13px] text-[var(--text-muted)]">No scheduled videos yet.</p>
          ) : (
            <ul className="divide-y divide-[var(--border-default)]">
              {scheduledVideos.slice(0, 5).map((v) => (
                <li key={v.id} className="px-5 py-3 flex items-center justify-between gap-2 text-[13px]">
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
          <div className="border-b border-[var(--border-default)] px-5 py-3.5 flex items-center justify-between">
            <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">Recent Activity</h3>
            <Link to="/portal/notifications" className="text-[12.5px] font-medium text-[var(--accent-primary)] inline-flex items-center gap-1 hover:underline">
              Notifications <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          {notifications.length === 0 ? (
            <p className="px-5 py-8 text-center text-[13px] text-[var(--text-muted)]">Updates from our editing team will appear here.</p>
          ) : (
            <ul className="divide-y divide-[var(--border-default)]">
              {notifications.slice(0, 5).map((n) => (
                <li key={n.id} className="px-5 py-3 flex items-start justify-between gap-3 text-[13px]">
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--text-primary)]">{n.title}</p>
                    <p className="text-[12px] text-[var(--text-muted)]">{n.message}</p>
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)] tabular-nums whitespace-nowrap">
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
