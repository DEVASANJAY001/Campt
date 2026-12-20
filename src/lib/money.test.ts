import { describe, it, expect } from 'vitest';
import {
  calculateInvoiceTotals,
  calculateLineTotalPaise,
  formatINR,
  rupeesToPaise,
} from './money';

describe('money (integer paise math)', () => {
  it('converts rupees to exact integer paise without float drift', () => {
    expect(rupeesToPaise(300)).toBe(30000);
    expect(rupeesToPaise('₹7,500.50')).toBe(750050);
    expect(rupeesToPaise(19.99)).toBe(1999);
    expect(() => rupeesToPaise(-5)).toThrow();
  });

  it('formats INR with Indian numbering grouping', () => {
    expect(formatINR(750000)).toBe('₹7,500.00');
    expect(formatINR(12500000, { compact: true })).toBe('₹1,25,000');
  });

  it('computes the standard 20-video + channel management package accurately', () => {
    const totals = calculateInvoiceTotals({
      items: [
        { quantity: 20, unitPricePaise: 30000 }, // ₹6,000
        { quantity: 1, unitPricePaise: 150000 }, // ₹1,500
      ],
      advancePercent: 50,
    });
    expect(totals.subtotalPaise).toBe(750000);
    expect(totals.taxPaise).toBe(0);
    expect(totals.grandTotalPaise).toBe(750000);
    expect(totals.advanceRequiredPaise).toBe(375000);
    expect(totals.balancePaise).toBe(750000);
  });

  it('applies discount, 18% GST, and verified partial payments cleanly', () => {
    const totals = calculateInvoiceTotals({
      items: [
        { quantity: 25, unitPricePaise: 30000 }, // ₹7,500
        { quantity: 1, unitPricePaise: 150000 }, // ₹1,500
        { quantity: 3, unitPricePaise: 20000 }, // ₹600 thumbnails
      ],
      discountPaise: 60000, // ₹600 discount -> ₹9,000 taxable
      taxRatePercent: 18, // ₹1,620 GST -> ₹10,620 grand total
      verifiedPaidPaise: 500000, // ₹5,000 paid
      advancePercent: 50,
    });
    expect(totals.subtotalPaise).toBe(960000);
    expect(totals.taxableAmountPaise).toBe(900000);
    expect(totals.taxPaise).toBe(162000);
    expect(totals.grandTotalPaise).toBe(1062000);
    expect(totals.balancePaise).toBe(562000);
    expect(totals.advanceRequiredPaise).toBe(531000);
  });

  it('clamps discount at subtotal and balance at zero on overpayment', () => {
    const totals = calculateInvoiceTotals({
      items: [{ quantity: 1, unitPricePaise: 100000 }],
      discountPaise: 500000,
      verifiedPaidPaise: 200000,
    });
    expect(totals.discountPaise).toBe(100000);
    expect(totals.grandTotalPaise).toBe(0);
    expect(totals.balancePaise).toBe(0);
  });

  it('handles fractional quantity safely', () => {
    expect(calculateLineTotalPaise(1.5, 33333)).toBe(50000);
    expect(calculateLineTotalPaise(-2, 30000)).toBe(0);
  });
});
