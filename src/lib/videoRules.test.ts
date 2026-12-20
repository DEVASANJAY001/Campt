import { describe, expect, it } from 'vitest';
import {
  canAttachVideoToInvoice,
  computeVideoStats,
  eligibilityToBillingStatus,
  filterAndSortVideos,
  getRevisionAllowanceState,
  resolveBillableEligibility,
  validateVideoForm,
  type VideoFormValues,
} from './videoRules';
import { createDemoSeedState } from '../data/seedData';

const VALID_VIDEO: VideoFormValues = {
  title: 'YouTube Growth Guide 2026',
  clientId: 'cli-1',
  description: 'Dynamic pacing + subtitles',
  durationMinutes: '8.5',
  receivedDate: '2026-12-20',
  deadline: '2026-12-24',
  assignedEditor: 'Arjun',
  editingRateRupees: '300',
  internalNotes: '',
  rawFootageUrl: 'https://drive.google.com/example/raw',
  referenceUrl: 'https://youtube.com/watch?v=ref',
  finalVideoUrl: '',
  youtubeUrl: '',
  scheduledPublishDate: '2026-12-25',
  publishedDate: '',
  billableEligibility: 'not_reviewed',
  billableReason: '',
  billingNotes: '',
};

describe('videoRules', () => {
  it('validates video form fields and rejects bad URLs or negative rates', () => {
    expect(validateVideoForm(VALID_VIDEO)).toEqual({});
    const errs = validateVideoForm({
      ...VALID_VIDEO,
      title: '',
      clientId: '',
      durationMinutes: '0',
      editingRateRupees: '-100',
      rawFootageUrl: 'ftp://bad-url',
      youtubeUrl: 'not-a-url',
    });
    expect(errs.title).toBeTruthy();
    expect(errs.clientId).toBeTruthy();
    expect(errs.durationMinutes).toBeTruthy();
    expect(errs.editingRateRupees).toBeTruthy();
    expect(errs.rawFootageUrl).toBeTruthy();
    expect(errs.youtubeUrl).toBeTruthy();
  });

  it('tracks the 2-included-revisions allowance accurately', () => {
    expect(getRevisionAllowanceState(0, 2)).toEqual({
      used: 0,
      includedLimit: 2,
      remainingIncluded: 2,
      allowanceExhausted: false,
      extraCount: 0,
    });
    expect(getRevisionAllowanceState(2, 2)).toEqual({
      used: 2,
      includedLimit: 2,
      remainingIncluded: 0,
      allowanceExhausted: true,
      extraCount: 0,
    });
    expect(getRevisionAllowanceState(4, 2)).toEqual({
      used: 4,
      includedLimit: 2,
      remainingIncluded: 0,
      allowanceExhausted: true,
      extraCount: 2,
    });
  });

  it('prevents duplicate billing and keeps invoiced locks intact', () => {
    const state = createDemoSeedState();
    const invoicedVideo = state.videos.find((v) => v.billingStatus === 'invoiced')!;
    const eligibleVideo = state.videos.find((v) => v.billingStatus === 'eligible')!;
    const unbilledVideo = state.videos.find((v) => v.billingStatus === 'unbilled')!;

    expect(resolveBillableEligibility(invoicedVideo)).toBe('billable');
    expect(eligibilityToBillingStatus('non_billable', 'invoiced')).toBe('invoiced');
    expect(canAttachVideoToInvoice(invoicedVideo).ok).toBe(false);
    expect(canAttachVideoToInvoice(eligibleVideo).ok).toBe(true);
    expect(canAttachVideoToInvoice(unbilledVideo).ok).toBe(false);
  });

  it('computes accurate stats, filters, and sorts from real records', () => {
    const state = createDemoSeedState();
    const stats = computeVideoStats(state.videos);
    expect(stats.total).toBe(state.videos.length);
    expect(stats.published).toBe(state.videos.filter((v) => v.status === 'published').length);

    const byEditor = filterAndSortVideos(state.videos, {
      search: '',
      clientId: 'all',
      editor: 'Sneha',
      status: 'all',
      eligibility: 'all',
      includeArchived: false,
      sortField: 'deadline',
      sortDir: 'asc',
    });
    expect(byEditor.length).toBeGreaterThan(0);
    expect(byEditor.every((v) => v.assignedEditor === 'Sneha')).toBe(true);

    const onlyBillable = filterAndSortVideos(state.videos, {
      search: '',
      clientId: 'all',
      editor: 'all',
      status: 'all',
      eligibility: 'billable',
      includeArchived: false,
      sortField: 'receivedDate',
      sortDir: 'desc',
    });
    expect(onlyBillable.every((v) => resolveBillableEligibility(v) === 'billable')).toBe(true);
  });
});
