import type {
  BillableEligibility,
  Video,
  VideoBillingStatus,
  VideoStatus,
} from '../types/domain';
import { isValidUrlOptional } from './clientRules';

export const DEFAULT_EDITORS = ['Unassigned'] as const;

export function resolveBillableEligibility(video: Video): BillableEligibility {
  if (video.billableEligibility) return video.billableEligibility;
  if (video.billingStatus === 'eligible' || video.billingStatus === 'invoiced') return 'billable';
  if (video.billingStatus === 'waived') return 'non_billable';
  return 'not_reviewed';
}

export function eligibilityToBillingStatus(
  eligibility: BillableEligibility,
  currentStatus: VideoBillingStatus,
): VideoBillingStatus {
  // Never overwrite an already-invoiced lock
  if (currentStatus === 'invoiced') return 'invoiced';
  switch (eligibility) {
    case 'billable':
      return 'eligible';
    case 'non_billable':
      return 'waived';
    case 'on_hold':
    case 'not_reviewed':
    default:
      return 'unbilled';
  }
}

export function canAttachVideoToInvoice(video: Video): { ok: true } | { ok: false; reason: string } {
  if (video.archivedAt) {
    return { ok: false, reason: 'Archived videos cannot be invoiced.' };
  }
  if (video.billingStatus === 'invoiced' || video.invoicedInvoiceId) {
    return {
      ok: false,
      reason: `Duplicate billing blocked: video is already attached to invoice ${video.invoicedInvoiceId ?? ''}.`.trim(),
    };
  }
  const elig = resolveBillableEligibility(video);
  if (elig !== 'billable') {
    return { ok: false, reason: `Video eligibility is "${elig.replace('_', ' ')}", not Billable.` };
  }
  return { ok: true };
}

export interface RevisionAllowanceState {
  used: number;
  includedLimit: number;
  remainingIncluded: number;
  allowanceExhausted: boolean;
  extraCount: number;
}

export function getRevisionAllowanceState(
  revisionCount: number,
  maxRevisions = 2,
): RevisionAllowanceState {
  const safeCount = Math.max(0, revisionCount);
  const safeLimit = Math.max(0, maxRevisions);
  const remainingIncluded = Math.max(0, safeLimit - safeCount);
  const extraCount = Math.max(0, safeCount - safeLimit);
  return {
    used: safeCount,
    includedLimit: safeLimit,
    remainingIncluded,
    allowanceExhausted: safeCount >= safeLimit,
    extraCount,
  };
}

export interface VideoFormValues {
  title: string;
  clientId: string;
  description: string;
  durationMinutes: string;
  receivedDate: string;
  deadline: string;
  assignedEditor: string;
  editingRateRupees: string;
  internalNotes: string;
  rawFootageUrl: string;
  referenceUrl: string;
  finalVideoUrl: string;
  youtubeUrl: string;
  scheduledPublishDate: string;
  publishedDate: string;
  billableEligibility: BillableEligibility;
  billableReason: string;
  billingNotes: string;
}

export function validateVideoForm(values: VideoFormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!values.title.trim()) errors.title = 'Video title is required.';
  if (!values.clientId) errors.clientId = 'Select an existing client.';
  if (!values.receivedDate) errors.receivedDate = 'Received date is required.';
  if (!values.deadline) errors.deadline = 'Deadline is required.';

  const dur = Number(values.durationMinutes);
  if (!Number.isFinite(dur) || dur <= 0 || dur > 600) {
    errors.durationMinutes = 'Enter a duration between 0.5 and 600 minutes.';
  }

  const rate = Number(values.editingRateRupees);
  if (values.editingRateRupees.trim() === '' || !Number.isFinite(rate) || rate < 0) {
    errors.editingRateRupees = 'Editing rate must be ₹0 or higher.';
  }

  if (!isValidUrlOptional(values.rawFootageUrl)) {
    errors.rawFootageUrl = 'Enter a valid http(s) URL.';
  }
  if (!isValidUrlOptional(values.referenceUrl)) {
    errors.referenceUrl = 'Enter a valid http(s) URL.';
  }
  if (!isValidUrlOptional(values.finalVideoUrl)) {
    errors.finalVideoUrl = 'Enter a valid http(s) URL.';
  }
  if (!isValidUrlOptional(values.youtubeUrl)) {
    errors.youtubeUrl = 'Enter a valid http(s) URL.';
  }

  return errors;
}

export interface VideoFilterOptions {
  search: string;
  clientId: string;
  editor: string;
  status: 'all' | VideoStatus;
  eligibility: 'all' | BillableEligibility;
  includeArchived: boolean;
  sortField: 'deadline' | 'receivedDate' | 'title';
  sortDir: 'asc' | 'desc';
}

export function filterAndSortVideos(videos: Video[], options: VideoFilterOptions): Video[] {
  const q = options.search.trim().toLowerCase();

  const filtered = videos.filter((v) => {
    if (!options.includeArchived && v.archivedAt) return false;
    if (q) {
      const hit =
        v.title.toLowerCase().includes(q) ||
        v.id.toLowerCase().includes(q) ||
        v.assignedEditor.toLowerCase().includes(q);
      if (!hit) return false;
    }
    if (options.clientId !== 'all' && v.clientId !== options.clientId) return false;
    if (options.editor !== 'all' && v.assignedEditor !== options.editor) return false;
    if (options.status !== 'all' && v.status !== options.status) return false;
    if (options.eligibility !== 'all' && resolveBillableEligibility(v) !== options.eligibility) {
      return false;
    }
    return true;
  });

  const dir = options.sortDir === 'asc' ? 1 : -1;
  return [...filtered].sort((a, b) => {
    if (options.sortField === 'title') return a.title.localeCompare(b.title) * dir;
    if (options.sortField === 'receivedDate') return a.receivedDate.localeCompare(b.receivedDate) * dir;
    return a.deadline.localeCompare(b.deadline) * dir;
  });
}

export interface VideoStatsSummary {
  total: number;
  editing: number;
  awaitingApproval: number;
  revisionRequested: number;
  approved: number;
  published: number;
}

export function computeVideoStats(videos: Video[]): VideoStatsSummary {
  const active = videos.filter((v) => !v.archivedAt);
  return {
    total: active.length,
    editing: active.filter((v) => v.status === 'editing').length,
    awaitingApproval: active.filter((v) => v.status === 'awaiting_approval').length,
    revisionRequested: active.filter((v) => v.status === 'revision_requested').length,
    approved: active.filter((v) => v.status === 'approved').length,
    published: active.filter((v) => v.status === 'published').length,
  };
}
