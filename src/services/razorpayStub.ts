/**
 * Razorpay Integration Scaffold (Inactive in V1 — Manual Payments Only).
 *
 * Security Rules for Future Activation:
 * 1. NEVER place Razorpay Key Secret or Webhook Secret in frontend `VITE_*` env vars.
 * 2. Order creation (`orders.create`) must happen in a trusted Cloud Function.
 * 3. NEVER mark a payment as `verified` solely from a frontend Checkout callback or redirect.
 * 4. Confirm payments ONLY via a server-side webhook (`payment.captured`) verified with
 *    HMAC-SHA256 (`X-Razorpay-Signature`) using timing-safe comparison.
 */

export const RAZORPAY_INTEGRATION_STATUS = {
  enabled: false as const,
  mode: 'manual_only' as const,
  webhookEndpointPlaceholder: '/api/webhooks/razorpay',
  notes: 'Manual payment recording and verification are active. Online gateway collection is intentionally disabled in V1.',
};

export interface RazorpayWebhookContract {
  event: 'payment.captured' | 'payment.failed' | 'refund.processed';
  orderId: string;
  paymentId: string;
  amountPaise: number;
  currency: 'INR';
  invoiceId: string;
}
