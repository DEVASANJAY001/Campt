import type { ClientPackage, Video } from '../types/domain';
import { calculateLineTotalPaise } from './money';
import { resolveBillableEligibility } from './videoRules';

export interface PackageBreakdown {
  targetVideos: number;
  editingRatePaise: number;
  channelManagementFeePaise: number;
  advancePaymentPercent: number;
  plannedEditingPaise: number;
  plannedTotalPaise: number;
  receivedCount: number;
  completedCount: number;
  billableCount: number;
  nonBillableCount: number;
  unreviewedCount: number;
  remainingCount: number;
  overTargetCount: number;
  actualEditingPaise: number;
  actualEstimatedTotalPaise: number;
  usagePercent: number;
}

/**
 * Resolves the effective per-video editing rate in integer paise.
 * Client-submitted portal videos are saved at 0 paise for rule safety,
 * so they inherit the client's active package rate automatically.
 */
export function resolveVideoEditingRatePaise(
  video: Pick<Video, 'editingRatePaise' | 'submittedByClient'>,
  pkg: Pick<ClientPackage, 'editingRatePaise'> | undefined,
  fallbackRatePaise = 30000,
): number {
  const hasExplicitRate =
    typeof video.editingRatePaise === 'number' &&
    video.editingRatePaise >= 0 &&
    !(video.submittedByClient && video.editingRatePaise === 0);
  if (hasExplicitRate) return video.editingRatePaise;
  return pkg?.editingRatePaise ?? fallbackRatePaise;
}

/**
 * Single source of truth for displaying agreed monthly plan charges AND
 * live month-to-date usage/estimate on both Admin and Client screens.
 */
export function computePackageBreakdown(params: {
  activePackage?: ClientPackage | null;
  videos: Video[];
  monthKey: string; // YYYY-MM
}): PackageBreakdown {
  const pkg = params.activePackage;
  const targetVideos = pkg?.monthlyVideoTarget ?? 0;
  const editingRatePaise = pkg?.editingRatePaise ?? 0;
  const channelManagementFeePaise = pkg?.channelManagementFeePaise ?? 0;
  const advancePaymentPercent = pkg?.advancePaymentPercent ?? 50;

  const plannedEditingPaise = calculateLineTotalPaise(targetVideos, editingRatePaise);
  const plannedTotalPaise = plannedEditingPaise + channelManagementFeePaise;

  const monthVideos = params.videos.filter(
    (v) => !v.archivedAt && v.receivedDate.startsWith(params.monthKey),
  );

  let completedCount = 0;
  let billableCount = 0;
  let nonBillableCount = 0;
  let unreviewedCount = 0;
  let actualEditingPaise = 0;

  for (const v of monthVideos) {
    if (v.status === 'approved' || v.status === 'scheduled' || v.status === 'published') {
      completedCount++;
    }
    const elig = resolveBillableEligibility(v);
    if (elig === 'billable') {
      billableCount++;
      actualEditingPaise += resolveVideoEditingRatePaise(v, pkg ?? undefined, editingRatePaise);
    } else if (elig === 'non_billable') {
      nonBillableCount++;
    } else {
      unreviewedCount++;
    }
  }

  const receivedCount = monthVideos.length;
  const remainingCount = Math.max(0, targetVideos - receivedCount);
  const overTargetCount = Math.max(0, receivedCount - targetVideos);
  const usagePercent =
    targetVideos > 0 ? Math.min(100, Math.round((receivedCount / targetVideos) * 100)) : 0;

  return {
    targetVideos,
    editingRatePaise,
    channelManagementFeePaise,
    advancePaymentPercent,
    plannedEditingPaise,
    plannedTotalPaise,
    receivedCount,
    completedCount,
    billableCount,
    nonBillableCount,
    unreviewedCount,
    remainingCount,
    overTargetCount,
    actualEditingPaise,
    actualEstimatedTotalPaise: actualEditingPaise + channelManagementFeePaise,
    usagePercent,
  };
}
