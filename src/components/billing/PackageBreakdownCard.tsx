import { Lock, Pencil, Film } from 'lucide-react';
import { formatINR } from '../../lib/money';
import { formatMonthLabel } from '../../lib/dates';
import { computePackageBreakdown } from '../../lib/packageSummary';
import type { ClientPackage, Video } from '../../types/domain';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface PackageBreakdownCardProps {
  activePackage?: ClientPackage | null;
  videos: Video[];
  monthKey: string;
  /** Provided on Admin screens so admin can edit rates/target anytime. */
  onEditPackage?: () => void;
  /** Optional 1-click admin toggle to add or remove Channel Management. */
  onToggleChannelManagement?: () => void;
  /** Show "Admin-managed" lock badge on Client Portal screens. */
  readOnly?: boolean;
  /** Compact mode hides the month-to-date usage column (e.g. Profile sidebar). */
  planOnly?: boolean;
}

export function PackageBreakdownCard({
  activePackage,
  videos,
  monthKey,
  onEditPackage,
  onToggleChannelManagement,
  readOnly,
  planOnly,
}: PackageBreakdownCardProps) {
  if (!activePackage) {
    return (
      <section className="card-surface p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">Monthly Service Package</h3>
          <p className="mt-0.5 text-[13px] text-[var(--text-muted)]">No active package configured yet.</p>
        </div>
        {onEditPackage && (
          <Button variant="secondary" size="sm" onClick={onEditPackage}>
            <Pencil className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
            Configure Plan
          </Button>
        )}
      </section>
    );
  }

  const b = computePackageBreakdown({ activePackage, videos, monthKey });
  const hasManagement = b.channelManagementFeePaise > 0;

  return (
    <section className="card-surface overflow-hidden">
      <div className="border-b border-[var(--border-default)] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Film className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.7} aria-hidden="true" />
          <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">
            {b.targetVideos} Videos Monthly Plan
          </h3>
          {!hasManagement && (
            <Badge tone="neutral" dot={false}>Editing Only</Badge>
          )}
          {b.overTargetCount > 0 && !planOnly && (
            <Badge tone="warning" dot={false}>+{b.overTargetCount} over target</Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {readOnly && (
            <Badge tone="neutral" dot={false}>
              <Lock className="h-3 w-3 mr-1" aria-hidden="true" />
              Admin-managed
            </Badge>
          )}
          {onToggleChannelManagement && (
            <Button variant="ghost" size="sm" onClick={onToggleChannelManagement}>
              {hasManagement ? 'Remove Management' : 'Add Management'}
            </Button>
          )}
          {onEditPackage && (
            <Button variant="secondary" size="sm" onClick={onEditPackage}>
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
              Edit Plan
            </Button>
          )}
        </div>
      </div>

      <div className={planOnly ? 'p-5' : 'grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[var(--border-default)]'}>
        {/* Left: Agreed Monthly Plan Breakdown */}
        <div className={planOnly ? 'space-y-3' : 'p-5 space-y-3'}>
          <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Agreed Plan Breakdown
          </p>
          <dl className="space-y-2 text-[13px]">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[var(--text-secondary)] tabular-nums">
                Editing ({b.targetVideos} × {formatINR(b.editingRatePaise, { compact: true })})
              </dt>
              <dd className="font-medium tabular-nums text-[var(--text-primary)]">
                {formatINR(b.plannedEditingPaise)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[var(--text-secondary)]">Channel Management</dt>
              <dd className={hasManagement ? 'font-medium tabular-nums text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}>
                {hasManagement ? formatINR(b.channelManagementFeePaise) : 'Not included'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-[var(--border-default)] pt-2">
              <dt className="font-semibold text-[var(--text-primary)]">Total / Month</dt>
              <dd className="text-[15px] font-semibold tabular-nums text-[var(--text-primary)]">
                {formatINR(b.plannedTotalPaise)}
              </dd>
            </div>
          </dl>
          <p className="text-[11.5px] text-[var(--text-muted)] tabular-nums">
            {b.advancePaymentPercent}% advance policy · Extra videos are billed per video at {formatINR(b.editingRatePaise, { compact: true })} after review.
          </p>
        </div>

        {/* Right: Actual This Month Usage & Charge Estimate */}
        {!planOnly && (
          <div className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                {formatMonthLabel(monthKey)} Usage &amp; Estimate
              </p>
              <span className="text-[12px] font-semibold tabular-nums text-[var(--text-primary)]">
                {b.receivedCount} / {b.targetVideos} videos
              </span>
            </div>

            <div
              className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]"
              role="progressbar"
              aria-valuenow={b.usagePercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Monthly video usage"
            >
              <div
                className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-300"
                style={{ width: `${b.usagePercent}%` }}
              />
            </div>

            <dl className="space-y-2 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--text-secondary)] tabular-nums">
                  Billable edits ({b.billableCount} × {formatINR(b.editingRatePaise, { compact: true })})
                </dt>
                <dd className="font-medium tabular-nums text-[var(--text-primary)]">
                  {formatINR(b.actualEditingPaise)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[var(--text-secondary)]">Channel Management</dt>
                <dd className="font-medium tabular-nums text-[var(--text-primary)]">
                  {formatINR(b.channelManagementFeePaise)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-[var(--border-default)] pt-2">
                <dt className="font-semibold text-[var(--text-primary)]">Current Estimate</dt>
                <dd className="text-[15px] font-semibold tabular-nums text-[var(--text-primary)]">
                  {formatINR(b.actualEstimatedTotalPaise)}
                </dd>
              </div>
            </dl>

            <p className="text-[11.5px] text-[var(--text-muted)] tabular-nums">
              {b.overTargetCount > 0
                ? `${b.overTargetCount} above plan target`
                : `${b.remainingCount} remaining in plan`}{' '}
              · {b.unreviewedCount} pending review
              {b.nonBillableCount > 0 ? ` · ${b.nonBillableCount} non-billable` : ''}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
