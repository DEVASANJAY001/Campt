import { jsPDF } from 'jspdf';
import type { Client, Invoice, Payment, StudioSettings } from '../types/domain';
import { PAYMENT_KIND_LABELS, PAYMENT_METHOD_LABELS } from '../types/domain';
import { formatDateIN } from './dates';

function formatPdfINR(paise: number): string {
  const num = (Math.round(paise) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `INR ${num}`;
}

export function downloadPaymentReceiptPdf(params: {
  payment: Payment;
  invoice?: Invoice;
  client?: Client;
  settings: StudioSettings;
}) {
  const { payment, invoice, client, settings } = params;
  const bizName = invoice?.snapshot?.businessName || settings.businessName || 'Studio Admin';
  const bizEmail = invoice?.snapshot?.email || settings.email || '';
  const bizPhone = invoice?.snapshot?.phone || settings.phone || '';
  const bizAddress = invoice?.snapshot?.address || settings.address || '';

  const receiptNo = payment.receiptNumber || `RCP-${payment.id.slice(-6).toUpperCase()}`;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 44;

  // Header brand square
  doc.setFillColor(22, 163, 74);
  doc.roundedRect(margin, 40, 28, 28, 6, 6, 'F');
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(2.4);
  doc.line(margin + 8, 55, margin + 13, 60);
  doc.line(margin + 13, 60, margin + 21, 49);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(bizName, margin + 38, 54);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  if (bizAddress) doc.text(bizAddress, margin + 38, 68, { maxWidth: 260 });
  const contact = [bizEmail, bizPhone].filter(Boolean).join('  |  ');
  if (contact) doc.text(contact, margin + 38, 82);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('PAYMENT RECEIPT', pageW - margin, 54, { align: 'right' });
  doc.setFontSize(10);
  doc.setTextColor(22, 101, 52);
  doc.text(receiptNo, pageW - margin, 70, { align: 'right' });
  doc.setFontSize(8.5);
  doc.text(`STATUS: ${payment.status.toUpperCase()}`, pageW - margin, 83, { align: 'right' });

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, 106, pageW - margin, 106);

  // Highlight amount received box
  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(187, 247, 208);
  doc.roundedRect(margin, 126, pageW - margin * 2, 68, 8, 8, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(22, 101, 52);
  doc.text('AMOUNT RECEIVED', margin + 20, 150);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text(formatPdfINR(payment.amountPaise), margin + 20, 178);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Payment Date: ${formatDateIN(payment.paymentDate)}`, pageW - margin - 20, 154, { align: 'right' });
  doc.text(`Type: ${PAYMENT_KIND_LABELS[payment.kind]}`, pageW - margin - 20, 172, { align: 'right' });

  // Details grid
  const rows: [string, string][] = [
    ['Received From', `${client?.channelName ?? 'Client'}${client?.name ? ` (${client.name})` : ''}`],
    ['Client Email', client?.email || '—'],
    ['Invoice Number', invoice?.invoiceNumber || '—'],
    ['Payment Method', PAYMENT_METHOD_LABELS[payment.method]],
    ['Transaction / Ref ID', payment.transactionRef],
    ['Verified On', payment.verifiedAt ? formatDateIN(payment.verifiedAt) : '—'],
    ['Verified By', payment.verifiedBy || 'Admin'],
    ['Invoice Total', invoice ? formatPdfINR(invoice.grandTotalPaise) : '—'],
    ['Remaining Invoice Balance', invoice ? formatPdfINR(invoice.balancePaise) : '—'],
  ];

  let y = 230;
  for (const [label, value] of rows) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(label, margin, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(value, pageW - margin, y, { align: 'right' });
    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y + 10, pageW - margin, y + 10);
    y += 28;
  }

  if (payment.notes) {
    y += 14;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Notes', margin, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(payment.notes, margin, y + 16, { maxWidth: pageW - margin * 2 });
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(148, 163, 184);
  doc.text('This is a computer-generated payment receipt confirming verified settlement.', margin, 780);

  doc.save(`${receiptNo}.pdf`);
}
