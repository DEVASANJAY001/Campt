import { describe, expect, it } from 'vitest';
import {
  buildClientListRows,
  filterAndSortClientRows,
  getClientPaymentStatus,
  hasPackagePricingChanged,
  paginateItems,
  validateClientForm,
  type ClientFormValues,
} from './clientRules';
import { createDemoSeedState } from '../data/seedData';
import type { ClientPackage, Invoice } from '../types/domain';
import { currentMonthKey } from './dates';

const VALID_FORM: ClientFormValues = {
  name: 'Neha Verma',
  channelName: 'DesignWithNeha',
  email: 'neha@designwithneha.in',
  phone: '+91 98200 11223',
  youtubeChannelUrl: 'https://youtube.com/@designwithneha',
  serviceStartDate: '2026-12-01',
  billingCycleStartDay: '1',
  paymentDueDays: '7',
  monthlyVideoTarget: '20',
  editingRateRupees: '300',
  channelManagementFeeRupees: '1500',
  advancePaymentPercent: '50',
  serviceRateOverridesRupees: { 'srv-thumb': '250' },
  notes: 'Prefers Friday uploads.',
};

describe('clientRules', () => {
  it('accepts valid client form values', () => {
    expect(validateClientForm(VALID_FORM)).toEqual({});
  });

  it('catches invalid email, phone, URL, cycle day, and negative rates', () => {
    const errors = validateClientForm({
      ...VALID_FORM,
      name: '',
      email: 'not-an-email',
      phone: '123',
      youtubeChannelUrl: 'ftp://invalid.url',
      billingCycleStartDay: '31',
      monthlyVideoTarget: '0',
      editingRateRupees: '-10',
      advancePaymentPercent: '120',
      serviceRateOverridesRupees: { 'srv-thumb': '-5' },
    });
    expect(errors.name).toBeTruthy();
    expect(errors.email).toBeTruthy();
    expect(errors.phone).toBeTruthy();
    expect(errors.youtubeChannelUrl).toBeTruthy();
    expect(errors.billingCycleStartDay).toBeTruthy();
    expect(errors.monthlyVideoTarget).toBeTruthy();
    expect(errors.editingRateRupees).toBeTruthy();
    expect(errors.advancePaymentPercent).toBeTruthy();
    expect(errors['override_srv-thumb']).toBeTruthy();
  });

  it('detects package pricing changes accurately to preserve historical pricing', () => {
    const basePkg: ClientPackage = {
      id: 'pkg-1',
      clientId: 'cli-1',
      monthlyVideoTarget: 20,
      editingRatePaise: 30000,
      channelManagementFeePaise: 150000,
      advancePaymentPercent: 50,
      serviceRateOverrides: { 'srv-thumb': 20000 },
      effectiveFrom: '2026-01-01',
      isActive: true,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    };

    expect(
      hasPackagePricingChanged(basePkg, {
        monthlyVideoTarget: 20,
        editingRatePaise: 30000,
        channelManagementFeePaise: 150000,
        advancePaymentPercent: 50,
        serviceRateOverrides: { 'srv-thumb': 20000 },
      }),
    ).toBe(false);

    expect(
      hasPackagePricingChanged(basePkg, {
        monthlyVideoTarget: 20,
        editingRatePaise: 35000, // Changed from ₹300 to ₹350
        channelManagementFeePaise: 150000,
        advancePaymentPercent: 50,
        serviceRateOverrides: { 'srv-thumb': 20000 },
      }),
    ).toBe(true);

    expect(
      hasPackagePricingChanged(basePkg, {
        monthlyVideoTarget: 20,
        editingRatePaise: 30000,
        channelManagementFeePaise: 150000,
        advancePaymentPercent: 50,
        serviceRateOverrides: { 'srv-thumb': 25000 }, // Changed override
      }),
    ).toBe(true);
  });

  it('derives client payment status accurately from invoice ledger', () => {
    const makeInv = (overrides: Partial<Invoice>): Invoice => ({
      id: 'i1',
      invoiceNumber: 'INV-1',
      clientId: 'c1',
      billingPeriodStart: '2026-12-01',
      billingPeriodEnd: '2026-12-31',
      issueDate: '2026-12-01',
      dueDate: '2099-12-31',
      status: 'paid',
      subtotalPaise: 750000,
      discountPaise: 0,
      taxRatePercent: 0,
      taxPaise: 0,
      grandTotalPaise: 750000,
      amountPaidPaise: 750000,
      balancePaise: 0,
      advanceRequiredPaise: 375000,
      notes: '',
      createdAt: '2026-12-01',
      updatedAt: '2026-12-01',
      ...overrides,
    });

    expect(getClientPaymentStatus([])).toBe('no_invoices');
    expect(getClientPaymentStatus([makeInv({ status: 'draft', balancePaise: 750000 })])).toBe('no_invoices');
    expect(getClientPaymentStatus([makeInv({ status: 'paid', balancePaise: 0 })])).toBe('paid');
    expect(getClientPaymentStatus([makeInv({ status: 'partially_paid', balancePaise: 300000 })])).toBe('partially_paid');
    expect(
      getClientPaymentStatus([makeInv({ status: 'sent', dueDate: '2020-01-01', balancePaise: 100000 })]),
    ).toBe('overdue');
  });

  it('filters, sorts, and paginates client list rows reliably', () => {
    const state = createDemoSeedState();
    const rows = buildClientListRows(state, currentMonthKey());
    expect(rows.length).toBe(5);

    const searchResult = filterAndSortClientRows(rows, {
      search: 'mindful',
      statusFilter: 'all',
      paymentFilter: 'all',
      sortField: 'channel',
      sortDir: 'asc',
    });
    expect(searchResult.map((r) => r.client.channelName)).toEqual(['Mindful Money India']);

    const inactive = filterAndSortClientRows(rows, {
      search: '',
      statusFilter: 'inactive',
      paymentFilter: 'all',
      sortField: 'channel',
      sortDir: 'asc',
    });
    expect(inactive.map((r) => r.client.channelName)).toEqual(['FitStride Athletics']);

    const sortedDesc = filterAndSortClientRows(rows, {
      search: '',
      statusFilter: 'all',
      paymentFilter: 'all',
      sortField: 'billing',
      sortDir: 'desc',
    });
    expect(sortedDesc[0].monthlyBillingPaise).toBeGreaterThanOrEqual(sortedDesc[1].monthlyBillingPaise);

    const page1 = paginateItems(rows, 1, 2);
    expect(page1.items.length).toBe(2);
    expect(page1.totalPages).toBe(3);
    expect(page1.startNumber).toBe(1);
    expect(page1.endNumber).toBe(2);

    const clamped = paginateItems(rows, 99, 2);
    expect(clamped.currentPage).toBe(3);
    expect(clamped.items.length).toBe(1);
  });
});
