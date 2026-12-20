import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { ComputedReport, ReportFilterOptions } from './reportRules';
import type { StudioSettings } from '../types/domain';
import { PAYMENT_METHOD_LABELS } from '../types/domain';
import { formatDateIN, todayISO } from './dates';

/**
 * Escapes a value for CSV and mitigates spreadsheet formula injection.
 */
export function csvCell(raw: string | number | undefined): string {
  let str = raw === undefined ? '' : String(raw);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function pdfINR(paise: number): string {
  const num = (Math.round(paise) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `INR ${num}`;
}

export function downloadReportCsv(report: ComputedReport, filters: ReportFilterOptions) {
  const lines: string[] = [];
  lines.push(['Business Report', `Filter Client: ${filters.clientId}`, `From: ${filters.dateFrom || 'All'}`, `To: ${filters.dateTo || 'All'}`].map(csvCell).join(','));
  lines.push('');

  lines.push(['REVENUE SUMMARY'].map(csvCell).join(','));
  lines.push(['Metric', 'Amount (INR)'].map(csvCell).join(','));
  lines.push(['Total Verified Revenue', (report.revenue.totalVerifiedPaise / 100).toFixed(2)].map(csvCell).join(','));
  lines.push(['Received This Month', (report.revenue.thisMonthPaise / 100).toFixed(2)].map(csvCell).join(','));
  lines.push(['Received This Year', (report.revenue.thisYearPaise / 100).toFixed(2)].map(csvCell).join(','));
  lines.push(['Outstanding Balance', (report.revenue.outstandingPaise / 100).toFixed(2)].map(csvCell).join(','));
  lines.push(['Overdue Balance', (report.revenue.overduePaise / 100).toFixed(2)].map(csvCell).join(','));
  lines.push('');

  lines.push(['CLIENT-WISE REVENUE'].map(csvCell).join(','));
  lines.push(['Channel', 'Client', 'Status', 'Videos Received', 'Published', 'Billed (INR)', 'Collected (INR)', 'Pending (INR)'].map(csvCell).join(','));
  for (const r of report.clients.rows) {
    lines.push([
      r.client.channelName,
      r.client.name,
      r.client.accountStatus,
      r.videosReceived,
      r.videosPublished,
      (r.billedPaise / 100).toFixed(2),
      (r.collectedPaise / 100).toFixed(2),
      (r.pendingPaise / 100).toFixed(2),
    ].map(csvCell).join(','));
  }
  lines.push('');

  lines.push(['PAYMENT HISTORY'].map(csvCell).join(','));
  lines.push(['Date', 'Reference', 'Method', 'Status', 'Amount (INR)'].map(csvCell).join(','));
  for (const p of report.filteredPayments) {
    lines.push([
      p.paymentDate,
      p.transactionRef,
      PAYMENT_METHOD_LABELS[p.method],
      p.status,
      (p.amountPaise / 100).toFixed(2),
    ].map(csvCell).join(','));
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `studio-report-${todayISO()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadReportPdf(
  report: ComputedReport,
  filters: ReportFilterOptions,
  settings: StudioSettings,
  filterLabel: string,
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const margin = 40;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(15, 23, 42);
  doc.text(`${settings.businessName || 'Studio'} — Business Report`, margin, 48);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Generated: ${formatDateIN(todayISO())}  |  Scope: ${filterLabel}  |  Range: ${filters.dateFrom || 'Start'} to ${filters.dateTo || 'Today'}`,
    margin,
    66,
  );

  // Revenue Summary table
  autoTable(doc, {
    startY: 88,
    margin: { left: margin, right: margin },
    head: [['Revenue Metric', 'Amount']],
    body: [
      ['Total Verified Revenue (Filtered)', pdfINR(report.revenue.totalVerifiedPaise)],
      ['Received This Month', pdfINR(report.revenue.thisMonthPaise)],
      ['Received This Year', pdfINR(report.revenue.thisYearPaise)],
      ['Outstanding Balance', pdfINR(report.revenue.outstandingPaise)],
      ['Overdue Balance', pdfINR(report.revenue.overduePaise)],
    ],
    headStyles: { fillColor: [15, 23, 42] },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
  });

  const y1 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 220;

  // Video Production Summary
  autoTable(doc, {
    startY: y1 + 18,
    margin: { left: margin, right: margin },
    head: [['Received', 'Editing', 'Awaiting Approval', 'Scheduled', 'Published']],
    body: [[
      String(report.videos.received),
      String(report.videos.editing),
      String(report.videos.awaitingApproval),
      String(report.videos.scheduled),
      String(report.videos.published),
    ]],
    headStyles: { fillColor: [37, 99, 235] },
  });

  const y2 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 320;

  // Client-wise Revenue
  autoTable(doc, {
    startY: y2 + 18,
    margin: { left: margin, right: margin },
    head: [['Channel', 'Videos', 'Published', 'Billed', 'Collected', 'Pending']],
    body: report.clients.rows.map((r) => [
      r.client.channelName,
      String(r.videosReceived),
      String(r.videosPublished),
      pdfINR(r.billedPaise),
      pdfINR(r.collectedPaise),
      pdfINR(r.pendingPaise),
    ]),
    headStyles: { fillColor: [15, 23, 42] },
    bodyStyles: { fontSize: 8.5 },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
    },
  });

  doc.save(`studio-report-${todayISO()}.pdf`);
}
