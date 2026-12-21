import { describe, expect, it } from 'vitest';
import { computePackageBreakdown, resolveVideoEditingRatePaise } from './packageSummary';
import type { ClientPackage, Video } from '../types/domain';

const pkg20: ClientPackage = {
  id: 'pkg-20',
  clientId: 'c1',
  monthlyVideoTarget: 20,
  editingRatePaise: 30000,
  channelManagementFeePaise: 150000,
  advancePaymentPercent: 50,
  serviceRateOverrides: {},
  effectiveFrom: '2026-12-01',
  isActive: true,
  createdAt: '',
  updatedAt: '',
};

const mkVideo = (overrides: Partial<Video>): Video => ({
  id: 'v',
  clientId: 'c1',
  title: 'Vid',
  description: '',
  receivedDate: '2026-12-05',
  assignedEditor: 'Unassigned',
  deadline: '2026-12-08',
  durationMinutes: 7,
  editingRatePaise: 30000,
  status: 'received',
  billableEligibility: 'not_reviewed',
  billingStatus: 'unbilled',
  revisionCount: 0,
  maxRevisions: 2,
  internalNotes: '',
  createdAt: '',
  updatedAt: '',
  ...overrides,
});

describe('packageSummary', () => {
  it('computes 20-video and 25-video monthly plans accurately in integer paise', () => {
    const b20 = computePackageBreakdown({ activePackage: pkg20, videos: [], monthKey: '2026-12' });
    expect(b20.plannedEditingPaise).toBe(600000);
    expect(b20.plannedTotalPaise).toBe(750000);

    const b25 = computePackageBreakdown({
      activePackage: { ...pkg20, monthlyVideoTarget: 25 },
      videos: [],
      monthKey: '2026-12',
    });
    expect(b25.plannedEditingPaise).toBe(750000);
    expect(b25.plannedTotalPaise).toBe(900000);
  });

  it('falls back to package rate for portal-submitted videos saved at 0 paise', () => {
    const portalVid = mkVideo({ submittedByClient: true, editingRatePaise: 0, billableEligibility: 'billable' });
    expect(resolveVideoEditingRatePaise(portalVid, pkg20)).toBe(30000);

    // Explicit admin override to 0 stays 0
    const freeVid = mkVideo({ submittedByClient: false, editingRatePaise: 0, billableEligibility: 'billable' });
    expect(resolveVideoEditingRatePaise(freeVid, pkg20)).toBe(0);
  });

  it('tracks billable counts, over-target counts, and actual estimated charges separately', () => {
    const videos = [
      mkVideo({ id: '1', billableEligibility: 'billable', status: 'published' }),
      mkVideo({ id: '2', billableEligibility: 'billable', submittedByClient: true, editingRatePaise: 0, status: 'approved' }),
      mkVideo({ id: '3', billableEligibility: 'non_billable', status: 'editing' }),
      mkVideo({ id: '4', billableEligibility: 'not_reviewed', status: 'received' }),
    ];
    const res = computePackageBreakdown({
      activePackage: { ...pkg20, monthlyVideoTarget: 2 },
      videos,
      monthKey: '2026-12',
    });
    expect(res.receivedCount).toBe(4);
    expect(res.overTargetCount).toBe(2);
    expect(res.remainingCount).toBe(0);
    expect(res.billableCount).toBe(2);
    expect(res.nonBillableCount).toBe(1);
    expect(res.unreviewedCount).toBe(1);
    expect(res.actualEditingPaise).toBe(60000);
    expect(res.actualEstimatedTotalPaise).toBe(210000);
  });
});
