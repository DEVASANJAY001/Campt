/**
 * Integer-paise monetary helpers.
 * All financial values are stored and calculated in integer paise (1 INR = 100 paise)
 * to eliminate IEEE 754 floating-point rounding drift.
 */

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const inrCompactFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function rupeesToPaise(rupees: number | string): number {
  const num = typeof rupees === 'string' ? Number(rupees.replace(/[₹,\s]/g, '')) : rupees;
  if (!Number.isFinite(num) || num < 0) {
    throw new Error(`Invalid rupee amount: ${String(rupees)}`);
  }
  return Math.round(num * 100);
}

export function paiseToRupees(paise: number): number {
  return paise / 100;
}

export function formatINR(paise: number, options?: { compact?: boolean }): string {
  const safePaise = Number.isFinite(paise) ? Math.round(paise) : 0;
  const rupees = safePaise / 100;
  if (options?.compact && safePaise % 100 === 0) {
    return inrCompactFormatter.format(rupees);
  }
  return inrFormatter.format(rupees);
}

export function formatINRShort(paise: number): string {
  const rupees = Math.round(paise) / 100;
  if (Math.abs(rupees) >= 100000) {
    return `₹${(rupees / 100000).toFixed(1)}L`;
  }
  if (Math.abs(rupees) >= 1000) {
    return `₹${(rupees / 1000).toFixed(rupees % 1000 === 0 ? 0 : 1)}k`;
  }
  return `₹${rupees.toFixed(0)}`;
}

export interface LineCalcInput {
  quantity: number;
  unitPricePaise: number;
}

export interface InvoiceTotals {
  subtotalPaise: number;
  discountPaise: number;
  taxableAmountPaise: number;
  taxPaise: number;
  grandTotalPaise: number;
  amountPaidPaise: number;
  balancePaise: number;
  advanceRequiredPaise: number;
}

export function calculateLineTotalPaise(quantity: number, unitPricePaise: number): number {
  if (!Number.isFinite(quantity) || quantity < 0) return 0;
  if (!Number.isFinite(unitPricePaise) || unitPricePaise < 0) return 0;
  return Math.round(quantity * unitPricePaise);
}

export function calculateInvoiceTotals(params: {
  items: LineCalcInput[];
  discountPaise?: number;
  taxRatePercent?: number;
  verifiedPaidPaise?: number;
  advancePercent?: number;
}): InvoiceTotals {
  const subtotalPaise = params.items.reduce(
    (sum, item) => sum + calculateLineTotalPaise(item.quantity, item.unitPricePaise),
    0,
  );
  const rawDiscount = Math.max(0, Math.round(params.discountPaise ?? 0));
  const discountPaise = Math.min(rawDiscount, subtotalPaise);
  const taxableAmountPaise = subtotalPaise - discountPaise;
  const taxRate = Math.max(0, params.taxRatePercent ?? 0);
  const taxPaise = Math.round((taxableAmountPaise * taxRate) / 100);
  const grandTotalPaise = taxableAmountPaise + taxPaise;
  const amountPaidPaise = Math.max(0, Math.round(params.verifiedPaidPaise ?? 0));
  const balancePaise = Math.max(0, grandTotalPaise - amountPaidPaise);
  const advancePercent = Math.min(100, Math.max(0, params.advancePercent ?? 0));
  const advanceRequiredPaise = Math.round((grandTotalPaise * advancePercent) / 100);

  return {
    subtotalPaise,
    discountPaise,
    taxableAmountPaise,
    taxPaise,
    grandTotalPaise,
    amountPaidPaise,
    balancePaise,
    advanceRequiredPaise,
  };
}
