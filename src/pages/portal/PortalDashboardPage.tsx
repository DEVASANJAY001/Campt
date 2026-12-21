import { Link } from 'react-router-dom';
import { UploadCloud, CheckSquare, FileText, CalendarDays, ArrowRight } from 'lucide-react';
import { useClientPortal } from '../../store/clientPortalStore';
import { useAuthRole } from '../../store/authRoleStore';
import { getEffectiveInvoiceStatus } from '../../store/selectors';
import { formatINR } from '../../lib/money';
import { currentMonthKey, formatDateIN, formatRelativeTime } from '../../lib/dates';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { PackageBreakdownCard } from '../../components/billing/PackageBreakdownCard';
import { ChannelSwitcherBar } from '../../components/portal/ChannelSwitcherBar';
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

  return (
    <div className="space-y-5">
      {/* Compact Multi-Channel Dropdown Switcher & Combined Totals (2+ channels only) */}
      <ChannelSwitcherBar
        channels={channelsSummary}
        activeClientId={clientId}
        onSelect={setActiveClientId}
      />

      {/* Welcome Banner — clean & concise on mobile (plan details live in PackageBreakdownCard below) */}
      <div className="card-surface p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[18px] sm:text-[19px] font-semibold tracking-[-0.015em] text-[var(--text-primary)] truncate">
            Hi, {client?.name || 'Creator'}
          </h2>
          <p className="mt-0.5 text-[12.5px] sm:text-[13px] text-[var(--text-muted)] truncate">
            {client?.channelName}
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
          <Link to="/portal/submit" className={awaitingCount > 0 ? '' : 'col-span-2 sm:col-span-1'}>
            <Button variant="primary" size="sm" className="w-full h-10 sm:h-9 justify-center">
              <UploadCloud className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Submit Footage
            </Button>
          </Link>
          {awaitingCount > 0 && (
            <Link to="/portal/approvals">
              <Button variant="secondary" size="sm" className="w-full h-10 sm:h-9 justify-center">
                <CheckSquare className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Review ({awaitingCount})
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Sleek Unified 3×2 Video Status Grid (hairline dividers inside one crisp card) */}
      <section aria-label="Video status summary" className="card-surface overflow-hidden">
        <div className="grid grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Received', val: activePackage ? `${receivedThisMonth}` : String(receivedThisMonth), sub: activePackage ? `/${activePackage.monthlyVideoTarget}` : '', to: '/portal/videos' },
            { label: 'Editing', val: String(editingCount), sub: '', to: '/portal/videos' },
            { label: 'Approval', val: String(awaitingCount), sub: '', to: '/portal/approvals', highlight: awaitingCount > 0 },
            { label: 'Approved', val: String(approvedCount), sub: '', to: '/portal/videos' },
            { label: 'Scheduled', val: String(scheduledVideos.length), sub: '', to: '/portal/calendar' },
            { label: 'Published', val: String(publishedCount), sub: '', to: '/portal/published' },
          ].map((item, idx) => (
            <Link
              key={item.label}
              to={item.to}
              className={`px-3.5 py-3 sm:px-4 sm:py-3.5 transition-colors hover:bg-[var(--bg-subtle)]/55 active:bg-[var(--bg-subtle)] border-[var(--border-default)] ${
                idx % 3 !== 0 ? 'border-l' : ''
              } ${idx >= 3 ? 'border-t lg:border-t-0' : ''} ${
                idx >= 3 ? 'lg:border-l' : ''
              }`}
            >
              <p className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)] truncate">
                {item.label}
              </p>
              <p
                className={`mt-1 text-[20px] sm:text-[22px] font-semibold tabular-nums leading-tight ${
                  item.highlight ? 'text-[var(--status-warning-text)]' : 'text-[var(--text-primary)]'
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

      {/* Side-by-side Balance & Next Upload cards even on mobile */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <Link
          to="/portal/invoices"
          className="card-surface p-3.5 sm:p-5 flex flex-col justify-between gap-2 transition-colors hover:border-[var(--border-strong)] active:bg-[var(--bg-subtle)]/50"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-[10.5px] sm:text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Outstanding Balance
            </p>
            <FileText className="h-4 w-4 shrink-0 text-[var(--text-muted)] hidden sm:block" strokeWidth={1.6} aria-hidden="true" />
          </div>
          <div>
            <p className="text-[18px] sm:text-[23px] font-semibold tabular-nums text-[var(--text-primary)] leading-tight">
              {formatINR(outstandingPaise, { compact: true })}
            </p>
            <p className={`mt-1 text-[11.5px] ${openInvoices.length > 0 ? 'text-[var(--status-warning-text)]' : 'text-[var(--status-success-text)]'}`}>
              {openInvoices.length > 0 ? `• ${openInvoices.length} unpaid` : '• All settled'}
            </p>
          </div>
        </Link>

        <Link
          to="/portal/calendar"
          className="card-surface p-3.5 sm:p-5 flex flex-col justify-between gap-2 transition-colors hover:border-[var(--border-strong)] active:bg-[var(--bg-subtle)]/50"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-[10.5px] sm:text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Next Upload
            </p>
            <CalendarDays className="h-4 w-4 shrink-0 text-[var(--text-muted)] hidden sm:block" strokeWidth={1.6} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            {scheduledVideos[0] ? (
              <>
                <p className="text-[18px] sm:text-[21px] font-semibold tabular-nums text-[var(--text-primary)] leading-tight truncate">
                  {formatDateIN(scheduledVideos[0].scheduledPublishDate).replace(/\s\d{4}$/, '')}
                </p>
                <p className="mt-1 text-[11.5px] text-[var(--text-muted)] truncate">
                  {scheduledVideos[0].scheduledTime ? `${scheduledVideos[0].scheduledTime} IST` : scheduledVideos[0].title}
                </p>
              </>
            ) : (
              <>
                <p className="text-[16px] sm:text-[18px] font-semibold text-[var(--text-primary)] leading-tight">—</p>
                <p className="mt-1 text-[11.5px] text-[var(--text-muted)]">None scheduled</p>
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
