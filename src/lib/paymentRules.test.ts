import { describe, expect, it } from 'vitest';
import {
  buildPaymentReminderMessage,
  buildWhatsAppReminderUrl,
  computePaymentDashboardStats,
  filterPayments,
  validatePaymentInput,
} from './paymentRules';
import { createDemoSeedState } from '../data/seedData';
import { currentMonthKey } from './dates';

describe('paymentRules', () => {
  it('validates client/invoice match, blocks cancelled invoices, zero amounts, and duplicate refs', () => {
    const state = createDemoSeedState();
    const inv = state.invoices.find((i) => i.status === 'sent')!;
    const cancelled = { ...inv, status: 'cancelled' as const };
    const existingRef = state.payments[0].transactionRef;

    expect(
      validatePaymentInput({
        invoice: inv,
        clientId: inv.clientId,
        amountPaise: 100000,
        transactionRef: 'UNIQUE-REF-999',
        existingPayments: state.payments,
      }).ok,
    ).toBe(true);

    expect(
      validatePaymentInput({
        invoice: cancelled,
        clientId: inv.clientId,
        amountPaise: 100000,
        transactionRef: 'NEW-1',
        existingPayments: [],
      }).ok,
    ).toBe(false);

    expect(
      validatePaymentInput({
        invoice: inv,
        clientId: 'wrong-client',
        amountPaise: 100000,
        transactionRef: 'NEW-2',
        existingPayments: [],
      }).ok,
    ).toBe(false);

    expect(
      validatePaymentInput({
        invoice: inv,
        clientId: inv.clientId,
        amountPaise: 0,
        transactionRef: 'NEW-3',
        existingPayments: [],
      }).ok,
    ).toBe(false);

    expect(
      validatePaymentInput({
        invoice: inv,
        clientId: inv.clientId,
        amountPaise: 100000,
        transactionRef: existingRef,
        existingPayments: state.payments,
      }).ok,
    ).toBe(false);
  });

  it('computes payment stats excluding pending payments and filtering accurately', () => {
    const state = createDemoSeedState();
    const pendingPay = {
      ...state.payments[0],
      id: 'pay-pend',
      status: 'pending' as const,
      amountPaise: 999900,
    };
    const statsWithout = computePaymentDashboardStats(state.payments, state.invoices, currentMonthKey());
    const statsWithPending = computePaymentDashboardStats(
      [...state.payments, pendingPay],
      state.invoices,
      currentMonthKey(),
    );
    expect(statsWithPending.totalReceivedPaise).toBe(statsWithout.totalReceivedPaise);
    expect(statsWithPending.pendingVerificationCount).toBe(1);

    const upiOnly = filterPayments(state.payments, {
      clientId: 'all',
      invoiceId: 'all',
      method: 'upi',
      status: 'verified',
      dateFrom: '',
      dateTo: '',
    });
    expect(upiOnly.every((p) => p.method === 'upi' && p.status === 'verified')).toBe(true);
  });

  it('builds payment reminders and valid WhatsApp links safely', () => {
    const state = createDemoSeedState();
    const inv = state.invoices.find((i) => i.status === 'overdue')!;
    const client = state.clients.find((c) => c.id === inv.clientId)!;
    const msg = buildPaymentReminderMessage({
      invoice: inv,
      client,
      businessName: 'Campt Studio',
      paymentInstructions: 'UPI: test@upi',
    });
    expect(msg).toContain(inv.invoiceNumber);
    expect(msg).toContain('overdue');

    expect(buildWhatsAppReminderUrl('+91 98111 77423', msg)).toContain('https://wa.me/919811177423?text=');
    expect(buildWhatsAppReminderUrl('9811177423', msg)).toContain('https://wa.me/919811177423?text=');
    expect(buildWhatsAppReminderUrl('1234', msg)).toBeNull();
  });
});
