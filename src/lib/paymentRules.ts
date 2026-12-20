import { getEffectiveInvoiceStatus } from '../store/selectors';
import { formatDateIN } from './dates';
import { formatINR } from './money';
import type { Client, Invoice, Payment, PaymentMethod, PaymentStatus } from '../types/domain';

export function validatePaymentInput(params: {
  invoice: Invoice | undefined;
  clientId: string;
  amountPaise: number;
  transactionRef: string;
  existingPayments: Payment[];
}): { ok: true } | { ok: false; error: string } {
  if (!params.invoice) {
    return { ok: false, error: 'Selected invoice not found.' };
  }
  if (params.invoice.status === 'cancelled') {
    return { ok: false, error: 'Payments cannot be applied to a cancelled invoice.' };
  }
  if (params.clientId && params.invoice.clientId !== params.clientId) {
    return { ok: false, error: 'Selected invoice does not belong to this client.' };
  }
  if (!Number.isFinite(params.amountPaise) || params.amountPaise <= 0) {
    return { ok: false, error: 'Payment amount must be greater than ₹0.00.' };
  }
  const ref = params.transactionRef.trim().toUpperCase();
  if (ref) {
    const dup = params.existingPayments.find(
      (p) => p.status !== 'rejected' && p.transactionRef.trim().toUpperCase() === ref,
    );
    if (dup) {
      return {
        ok: false,
        error: `Duplicate reference blocked: "${params.transactionRef.trim()}" is already recorded.`,
      };
    }
  }
  return { ok: true };
}

export function computePaymentDashboardStats(
  payments: Payment[],
  invoices: Invoice[],
  monthKey: string,
) {
  const verified = payments.filter((p) => p.status === 'verified');
  const totalReceivedPaise = verified.reduce((sum, p) => sum + p.amountPaise, 0);
  const receivedThisMonthPaise = verified
    .filter((p) => p.paymentDate.startsWith(monthKey))
    .reduce((sum, p) => sum + p.amountPaise, 0);

  const openInvoices = invoices.filter((inv) => {
    const eff = getEffectiveInvoiceStatus(inv);
    return eff !== 'cancelled' && eff !== 'draft' && eff !== 'paid' && inv.balancePaise > 0;
  });
  const totalOutstandingPaise = openInvoices.reduce((sum, inv) => sum + inv.balancePaise, 0);
  const overdueInvoices = openInvoices.filter((inv) => getEffectiveInvoiceStatus(inv) === 'overdue');
  const totalOverduePaise = overdueInvoices.reduce((sum, inv) => sum + inv.balancePaise, 0);

  return {
    totalReceivedPaise,
    receivedThisMonthPaise,
    totalOutstandingPaise,
    totalOverduePaise,
    pendingInvoicesCount: openInvoices.length,
    pendingVerificationCount: payments.filter((p) => p.status === 'pending').length,
  };
}

export interface PaymentFilterOptions {
  clientId: string;
  invoiceId: string;
  method: 'all' | PaymentMethod;
  status: 'all' | PaymentStatus;
  dateFrom: string;
  dateTo: string;
}

export function filterPayments(payments: Payment[], options: PaymentFilterOptions): Payment[] {
  return payments
    .filter((p) => {
      if (options.clientId !== 'all' && p.clientId !== options.clientId) return false;
      if (options.invoiceId !== 'all' && p.invoiceId !== options.invoiceId) return false;
      if (options.method !== 'all' && p.method !== options.method) return false;
      if (options.status !== 'all' && p.status !== options.status) return false;
      if (options.dateFrom && p.paymentDate < options.dateFrom) return false;
      if (options.dateTo && p.paymentDate > options.dateTo) return false;
      return true;
    })
    .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.createdAt.localeCompare(a.createdAt));
}

export function buildPaymentReminderMessage(params: {
  invoice: Invoice;
  client?: Client;
  businessName: string;
  paymentInstructions?: string;
}): string {
  const { invoice, client, businessName, paymentInstructions } = params;
  const eff = getEffectiveInvoiceStatus(invoice);
  const greetingName = client?.name || client?.channelName || 'there';
  const statusLine = eff === 'overdue' ? 'is now overdue' : `is due on ${formatDateIN(invoice.dueDate)}`;
  const sender = businessName || 'our studio';

  return [
    `Hi ${greetingName},`,
    `This is a gentle reminder from ${sender} that invoice ${invoice.invoiceNumber} for ${client?.channelName || 'your channel'} ${statusLine}.`,
    `Remaining balance: ${formatINR(invoice.balancePaise)} (Invoice total: ${formatINR(invoice.grandTotalPaise)}).`,
    paymentInstructions ? `Payment details: ${paymentInstructions}` : '',
    'Please share the transaction reference once paid. Thank you!',
  ]
    .filter(Boolean)
    .join('\n\n');
}

export function buildWhatsAppReminderUrl(phone: string | undefined, message: string): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, '');
  if (digits.length === 10) digits = `91${digits}`;
  if (digits.length < 11 || digits.length > 15) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
