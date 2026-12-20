import { describe, expect, it } from 'vitest';
import { buildBusinessReport } from './reportRules';
import { createDemoSeedState } from '../data/seedData';
import { csvCell } from './reportExport';

describe('reportRules & CSV escaping', () => {
  it('filters report metrics accurately by client and date range', () => {
    const state = createDemoSeedState();
    const all = buildBusinessReport(state, { clientId: 'all', dateFrom: '', dateTo: '' });
    const single = buildBusinessReport(state, { clientId: 'cli-2', dateFrom: '', dateTo: '' });

    expect(all.clients.total).toBe(state.clients.length);
    expect(single.clients.total).toBe(1);
    expect(single.filteredInvoices.every((i) => i.clientId === 'cli-2')).toBe(true);
    expect(single.filteredPayments.every((p) => p.clientId === 'cli-2')).toBe(true);
    expect(single.revenue.totalVerifiedPaise).toBeLessThanOrEqual(all.revenue.totalVerifiedPaise);

    const futureOnly = buildBusinessReport(state, {
      clientId: 'all',
      dateFrom: '2099-01-01',
      dateTo: '2099-12-31',
    });
    expect(futureOnly.revenue.totalVerifiedPaise).toBe(0);
    expect(futureOnly.videos.received).toBe(0);
  });

  it('prevents CSV formula injection and escapes quotes cleanly', () => {
    expect(csvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(csvCell('Hello, "World"')).toBe('"Hello, ""World"""');
    expect(csvCell(7500)).toBe('"7500"');
  });
});
