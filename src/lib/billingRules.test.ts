import { describe, expect, it } from 'vitest';
import {
  buildAutoDraftPreview,
  computeClientBillingPeriod,
  computeInvoicePaymentSummary,
  hasDuplicateInvoiceForPeriod,
  selectPackageForPeriod,
} from './billingRules';
import { createDemoSeedState } from '../data/seedData';
import type { ClientPackage, Invoice, InvoiceAdjustment, Payment } from '../types/domain';

describe('billingRules', () => {
  it('computes client billing cycle accurately for day 1 and mid-month cycle days', () => {
    expect(computeClientBillingPeriod(1, new Date(2026, 11, 20))).toEqual({
      start: '2026-12-01',
      end: '2026-12-31',
    });
    expect(computeClientBillingPeriod(5, new Date(2026, 11, 20))).toEqual({
      start: '2026-12-05',
      end: '2027-01-04',
    });
    expect(computeClientBillingPeriod(25, new Date(2026, 11, 10))).toEqual({
      start: '2026-11-25',
      end: '2026-12-24',
    });
  });

  it('selects historical package pricing overlapping the billing period', () => {
    const pkgs: ClientPackage[] = [
      {
        id: 'pkg-old',
        clientId: 'cli-1',
        monthlyVideoTarget: 20,
        editingRatePaise: 30000,
        channelManagementFeePaise: 150000,
        advancePaymentPercent: 50,
        serviceRateOverrides: {},
        effectiveFrom: '2026-01-01',
        effectiveTo: '2026-10-31',
        isActive: false,
        createdAt: '2026-01-01',
        updatedAt: '2026-10-31',
      },
      {
        id: 'pkg-new',
        clientId: 'cli-1',
        monthlyVideoTarget: 25,
        editingRatePaise: 35000,
        channelManagementFeePaise: 180000,
        advancePaymentPercent: 50,
        serviceRateOverrides: {},
        effectiveFrom: '2026-11-01',
        isActive: true,
        createdAt: '2026-11-01',
        updatedAt: '2026-11-01',
      },
    ];
    expect(selectPackageForPeriod(pkgs, 'cli-1', '2026-09-01', '2026-09-30')?.id).toBe('pkg-old');
    expect(selectPackageForPeriod(pkgs, 'cli-1', '2026-11-01', '2026-11-30')?.id).toBe('pkg-new');
  });

  it('bills strictly eligible non-invoiced videos and skips unreviewed/non-billable/on-hold', () => {
    const state = createDemoSeedState();
    const preview = buildAutoDraftPreview({
      state,
      clientId: 'cli-3',
      periodStart: '2026-01-01',
      periodEnd: '2026-12-31',
      includeManagementFee: true,
    });
    expect(preview.eligibleVideos.every((v) => v.billingStatus !== 'invoiced')).toBe(true);
    expect(preview.skippedCounts.notReviewed).toBeGreaterThanOrEqual(1);
    expect(preview.lines.some((l) => l.description.includes('YouTube Channel Management'))).toBe(true);
  });

  it('detects duplicate non-cancelled invoices for the same client & billing period', () => {
    const state = createDemoSeedState();
    const inv = state.invoices[0];
    expect(
      hasDuplicateInvoiceForPeriod(state.invoices, inv.clientId, inv.billingPeriodStart, inv.billingPeriodEnd),
    ).toBeDefined();

    const cancelledList = state.invoices.map((i) =>
      i.id === inv.id ? { ...i, status: 'cancelled' as const } : i,
    );
    expect(
      hasDuplicateInvoiceForPeriod(cancelledList, inv.clientId, inv.billingPeriodStart, inv.billingPeriodEnd),
    ).toBeUndefined();
  });

  it('computes 50% advance milestone, partial payments, credits, and overpayment without double counting', () => {
    const invoice: Invoice = {
      id: 'inv-t1',
      invoiceNumber: 'INV-2026-9001',
      clientId: 'cli-1',
      billingPeriodStart: '2026-12-01',
      billingPeriodEnd: '2026-12-31',
      issueDate: '2026-12-01',
      dueDate: '2026-12-08',
      status: 'partially_paid',
      subtotalPaise: 750000,
      discountPaise: 0,
      taxRatePercent: 0,
      taxPaise: 0,
      grandTotalPaise: 750000, // ₹7,500
      amountPaidPaise: 375000,
      balancePaise: 375000,
      advancePercent: 50,
      advanceRequiredPaise: 375000, // ₹3,750 milestone (NOT added charge!)
      notes: '',
      createdAt: '2026-12-01',
      updatedAt: '2026-12-01',
    };
    const payments: Payment[] = [
      {
        id: 'p1',
        invoiceId: 'inv-t1',
        clientId: 'cli-1',
        amountPaise: 375000,
        method: 'upi',
        kind: 'advance',
        status: 'verified',
        paymentDate: '2026-12-01',
        transactionRef: 'UTR1',
        notes: '',
        createdAt: '2026-12-01',
        updatedAt: '2026-12-01',
      },
      {
        id: 'p2',
        invoiceId: 'inv-t1',
        clientId: 'cli-1',
        amountPaise: 100000,
        method: 'upi',
        kind: 'partial',
        status: 'pending', // Pending MUST NOT reduce balance!
        paymentDate: '2026-12-05',
        transactionRef: 'UTR2',
        notes: '',
        createdAt: '2026-12-05',
        updatedAt: '2026-12-05',
      },
    ];
    const adjustments: InvoiceAdjustment[] = [
      {
        id: 'adj-1',
        invoiceId: 'inv-t1',
        clientId: 'cli-1',
        type: 'credit',
        amountPaise: 50000, // ₹500 credit note
        reason: 'Courtesy credit',
        performedBy: 'Admin',
        createdAt: '2026-12-06',
      },
    ];

    const summary = computeInvoicePaymentSummary(invoice, payments, adjustments);
    expect(summary.totalPaidPaise).toBe(375000);
    expect(summary.advanceReceivedPaise).toBe(375000);
    expect(summary.netCreditsPaise).toBe(50000);
    expect(summary.remainingBalancePaise).toBe(325000); // 7500 - 500 credit - 3750 paid
    expect(summary.overpaymentCreditPaise).toBe(0);

    // Overpayment test
    const overpaid = computeInvoicePaymentSummary(
      invoice,
      [{ ...payments[0], amountPaise: 800000 }],
      [],
    );
    expect(overpaid.remainingBalancePaise).toBe(0);
    expect(overpaid.overpaymentCreditPaise).toBe(50000);
  });
});
