import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  Client,
  Invoice,
  InvoiceAdjustment,
  InvoiceItem,
  Payment,
  StudioSettings,
} from '../types/domain';
import { computeInvoicePaymentSummary } from './billingRules';
import { formatDateIN } from './dates';
import { getEffectiveInvoiceStatus } from '../store/selectors';

/**
 * Formats integer paise as PDF-safe INR string ("INR 7,500.00").
 * Standard PDF Helvetica lacks the Unicode U+20B9 (₹) glyph, so "INR" guarantees
 * crisp, garble-free rendering on every desktop and mobile PDF viewer.
 */
function formatPdfINR(paise: number): string {
  const num = (Math.round(paise) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `INR ${num}`;
}

export function downloadInvoicePdf(params: {
  invoice: Invoice;
  items: InvoiceItem[];
  client?: Client;
  settings: StudioSettings;
  payments: Payment[];
  adjustments: InvoiceAdjustment[];
}) {
  const { invoice, items, client, settings, payments, adjustments } = params;
  const snap = invoice.snapshot;
  const bizName = snap?.businessName || settings.businessName || 'Studio Admin';
  const bizEmail = snap?.email || settings.email || '';
  const bizPhone = snap?.phone || settings.phone || '';
  const bizAddress = snap?.address || settings.address || '';
  const payInst = snap?.paymentInstructions || settings.paymentInstructions || '';

  const cliChannel = snap?.channelName || client?.channelName || 'Client';
  const cliName = snap?.clientName || client?.name || '';
  const cliEmail = snap?.clientEmail || client?.email || '';
  const cliPhone = snap?.clientPhone || client?.phone || '';

  const summary = computeInvoicePaymentSummary(invoice, payments, adjustments);
  const effStatus = getEffectiveInvoiceStatus(invoice).replace('_', ' ').toUpperCase();

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 42;

  // Brand mark square + Play triangle
  doc.setFillColor(37, 99, 235);
  doc.roundedRect(margin, 38, 28, 28, 6, 6, 'F');
  doc.setFillColor(255, 255, 255);
  doc.triangle(margin + 10, 45, margin + 10, 59, margin + 21, 52, 'F');

  // Business header
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(bizName, margin + 38, 52);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  let bizY = 66;
  if (bizAddress) {
    doc.text(bizAddress, margin + 38, bizY, { maxWidth: 260 });
    bizY += 12;
  }
  const bizContact = [bizEmail, bizPhone].filter(Boolean).join('  |  ');
  if (bizContact) {
    doc.text(bizContact, margin + 38, bizY);
  }

  // Invoice Title & Status badge (right)
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('INVOICE', pageW - margin, 52, { align: 'right' });

  doc.setFontSize(10);
  doc.setTextColor(37, 99, 235);
  doc.text(invoice.invoiceNumber, pageW - margin, 68, { align: 'right' });

  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`STATUS: ${effStatus}`, pageW - margin, 82, { align: 'right' });

  // Divider
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(1);
  doc.line(margin, 102, pageW - margin, 102);

  // Bill To + Metadata row
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('BILL TO', margin, 122);
  doc.text('INVOICE DETAILS', pageW - margin - 180, 122);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(cliChannel, margin, 138);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  let cy = 152;
  if (cliName) {
    doc.text(cliName, margin, cy);
    cy += 13;
  }
  if (cliEmail) {
    doc.text(cliEmail, margin, cy);
    cy += 13;
  }
  if (cliPhone) {
    doc.text(cliPhone, margin, cy);
  }

  const metaX = pageW - margin - 180;
  const valX = pageW - margin;
  const metaRows: [string, string][] = [
    ['Invoice Date:', formatDateIN(invoice.issueDate)],
    ['Due Date:', formatDateIN(invoice.dueDate)],
    ['Billing Period:', `${formatDateIN(invoice.billingPeriodStart)} – ${formatDateIN(invoice.billingPeriodEnd)}`],
  ];
  let my = 138;
  for (const [k, v] of metaRows) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(k, metaX, my);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(v, valX, my, { align: 'right' });
    my += 15;
  }

  // Line items table
  autoTable(doc, {
    startY: 205,
    margin: { left: margin, right: margin },
    head: [['Description', 'Qty', 'Unit Price', 'Amount']],
    body: items.map((item) => [
      item.description,
      String(item.quantity),
      formatPdfINR(item.unitPricePaise),
      formatPdfINR(item.lineTotalPaise),
    ]),
    theme: 'grid',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 9,
      halign: 'left',
    },
    bodyStyles: {
      fontSize: 9.2,
      textColor: [30, 41, 59],
      cellPadding: 8,
    },
    columnStyles: {
      1: { halign: 'right', cellWidth: 46 },
      2: { halign: 'right', cellWidth: 96 },
      3: { halign: 'right', cellWidth: 102, fontStyle: 'bold' },
    },
  });

  const afterTableY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 300;
  let y = afterTableY + 20;

  // Summary box (right aligned)
  const boxX = pageW - margin - 230;
  const sumRows: [string, string, boolean?][] = [
    ['Subtotal', formatPdfINR(invoice.subtotalPaise)],
  ];
  if (invoice.discountPaise > 0) {
    sumRows.push(['Discount', `- ${formatPdfINR(invoice.discountPaise)}`]);
  }
  if (invoice.taxRatePercent > 0) {
    sumRows.push([`Tax / GST (${invoice.taxRatePercent}%)`, formatPdfINR(invoice.taxPaise)]);
  }
  sumRows.push(['Total Charges', formatPdfINR(invoice.grandTotalPaise), true]);
  if (summary.netCreditsPaise > 0) {
    sumRows.push(['Credit Adjustments', `- ${formatPdfINR(summary.netCreditsPaise)}`]);
  } else if (summary.netCreditsPaise < 0) {
    sumRows.push(['Debit Adjustments', `+ ${formatPdfINR(Math.abs(summary.netCreditsPaise))}`]);
  }
  sumRows.push(['Verified Payments', `- ${formatPdfINR(summary.totalPaidPaise)}`]);
  sumRows.push(['Remaining Balance', formatPdfINR(summary.remainingBalancePaise), true]);

  for (const [label, val, bold] of sumRows) {
    if (bold) {
      doc.setFillColor(241, 245, 249);
      doc.rect(boxX - 8, y - 11, 238, 18, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
    }
    doc.setFontSize(9.5);
    doc.text(label, boxX, y);
    doc.text(val, pageW - margin, y, { align: 'right' });
    y += 18;
  }

  // Advance Milestone note (clearly NOT an added charge)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Advance milestone (${invoice.advancePercent ?? 50}%): ${formatPdfINR(summary.advanceRequiredPaise)} requested  |  ${formatPdfINR(summary.advanceReceivedPaise)} received`,
    margin,
    afterTableY + 26,
    { maxWidth: 265 },
  );

  if (summary.overpaymentCreditPaise > 0) {
    doc.setTextColor(22, 101, 52);
    doc.text(
      `Overpayment credit on account: ${formatPdfINR(summary.overpaymentCreditPaise)}`,
      margin,
      afterTableY + 52,
    );
  }

  // Footer instructions & terms
  let footY = Math.max(y + 24, afterTableY + 80);
  if (payInst) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text('Payment Instructions', margin, footY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(payInst, margin, footY + 14, { maxWidth: pageW - margin * 2 });
    footY += 42;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text('Terms & Conditions', margin, footY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(100, 116, 139);
  const terms = [
    '• Standard payment schedule: 50% advance milestone before work begins, remaining balance at cycle end.',
    '• Advance milestone is part of the total invoice charges, not an additional fee.',
    invoice.notes ? `• Note: ${invoice.notes}` : '• Please quote the invoice number on all bank/UPI payment references.',
  ];
  doc.text(terms, margin, footY + 14, { maxWidth: pageW - margin * 2 });

  doc.save(`${invoice.invoiceNumber}.pdf`);
}
