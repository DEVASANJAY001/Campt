import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Download, FileSpreadsheet, AlertCircle, Clock, TrendingUp, type LucideIcon } from 'lucide-react';
import {
  VectorClientsGroup,
  VectorFilmCut,
  VectorInvoiceRupee,
} from '../components/brand/StudioIcons';
import { useDataStore } from '../store/dataStore';
import { buildBusinessReport } from '../lib/reportRules';
import { downloadReportCsv, downloadReportPdf } from '../lib/reportExport';
import { formatINR, formatINRShort } from '../lib/money';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { DatePicker } from '../components/ui/DatePicker';
import { KpiCard } from '../components/dashboard/KpiCard';
import { useToast } from '../components/ui/Toast';

export function ReportsPage() {
  const { state } = useDataStore();
  const { pushToast } = useToast();

  const [clientId, setClientId] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const filters = { clientId, dateFrom, dateTo };
  const report = useMemo(() => buildBusinessReport(state, filters), [state, clientId, dateFrom, dateTo]);
  const selectedClientName =
    clientId === 'all'
      ? 'All Clients'
      : state.clients.find((c) => c.id === clientId)?.channelName || 'Client';

  const handleExportPdf = () => {
    downloadReportPdf(report, filters, state.settings, selectedClientName);
    pushToast('Business report PDF downloaded.');
  };

  const handleExportCsv = () => {
    downloadReportCsv(report, filters);
    pushToast('Business report CSV exported.');
  };

  return (
    <div className="space-y-6">
      {/* Header + Exports */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.07em] text-[var(--text-muted)]">
            Analytics &amp; Exports
          </p>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
            Revenue, production &amp; client analytics.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="secondary" size="sm" onClick={handleExportCsv}>
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </Button>
          <Button variant="primary" size="sm" onClick={handleExportPdf}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export PDF
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="card-surface p-3.5 flex flex-wrap items-center gap-2.5">
        <select
          aria-label="Filter report by client"
          value={clientId}
          onChange={(e) => setClientId(e.target.value)}
          className="h-9 rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
        >
          <option value="all">All Clients</option>
          {state.clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.channelName}
            </option>
          ))}
        </select>
        <DatePicker
          aria-label="From date"
          placeholder="From date"
          value={dateFrom}
          onChange={setDateFrom}
          className="w-[156px]"
        />
        <DatePicker
          aria-label="To date"
          placeholder="To date"
          value={dateTo}
          onChange={setDateTo}
          className="w-[156px]"
        />
        {(clientId !== 'all' || dateFrom || dateTo) && (
          <button
            type="button"
            onClick={() => {
              setClientId('all');
              setDateFrom('');
              setDateTo('');
            }}
            className="text-[12px] font-medium text-[var(--accent-primary)] hover:underline px-1"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Revenue Report KPIs */}
      <section className="space-y-3">
        <h2 className="text-[12px] font-semibold uppercase tracking-[0.07em] text-[var(--text-muted)]">
          Revenue Report
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3.5">
          <KpiCard
            label="Total Verified Revenue"
            value={formatINR(report.revenue.totalVerifiedPaise, { compact: true })}
            subtext="Matches active filters"
            icon={VectorInvoiceRupee as unknown as LucideIcon}
            tone="success"
          />
          <KpiCard
            label="Received This Month"
            value={formatINR(report.revenue.thisMonthPaise, { compact: true })}
            icon={TrendingUp}
          />
          <KpiCard
            label="Received This Year"
            value={formatINR(report.revenue.thisYearPaise, { compact: true })}
            icon={VectorInvoiceRupee as unknown as LucideIcon}
          />
          <KpiCard
            label="Outstanding Payments"
            value={formatINR(report.revenue.outstandingPaise, { compact: true })}
            icon={Clock}
            tone={report.revenue.outstandingPaise > 0 ? 'warning' : 'default'}
          />
          <KpiCard
            label="Overdue Payments"
            value={formatINR(report.revenue.overduePaise, { compact: true })}
            icon={AlertCircle}
            tone={report.revenue.overduePaise > 0 ? 'danger' : 'default'}
          />
        </div>
      </section>

      {/* Video Production Report Strip */}
      <section className="card-surface p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[14.5px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <VectorFilmCut className="h-4 w-4 text-[var(--accent-primary)]" />
            Video Production Report
          </h2>
          <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
            Active clients: <strong className="text-[var(--text-primary)]">{report.clients.active}</strong> / {report.clients.total} ({report.clients.inactive} inactive)
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: 'Received', val: report.videos.received },
            { label: 'Editing', val: report.videos.editing },
            { label: 'Awaiting Approval', val: report.videos.awaitingApproval },
            { label: 'Scheduled', val: report.videos.scheduled },
            { label: 'Published', val: report.videos.published },
          ].map((s) => (
            <div key={s.label} className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/45 px-3.5 py-2.5">
              <p className="text-[11.5px] text-[var(--text-muted)]">{s.label}</p>
              <p className="mt-0.5 text-[20px] font-semibold tabular-nums text-[var(--text-primary)]">{s.val}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Monthly Performance Chart */}
      <section className="card-surface p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">Monthly Performance (6 Months)</h2>
            <p className="text-[12.5px] text-[var(--text-muted)]">Billed vs. Verified Revenue Collected (INR)</p>
          </div>
          <div className="flex items-center gap-3 text-[11.5px] font-medium text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#a8a29e]" aria-hidden="true" />
              Billed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#c2410c]" aria-hidden="true" />
              Collected
            </span>
          </div>
        </div>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={report.monthly} margin={{ top: 8, right: 8, left: -12, bottom: 0 }} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--chart-axis)' }} dy={6} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11.5, fill: 'var(--chart-axis)' }} tickFormatter={(v: number) => formatINRShort(v * 100)} />
              <Tooltip
                cursor={{ fill: 'var(--bg-subtle)', opacity: 0.6 }}
                contentStyle={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                  borderRadius: '10px',
                  fontSize: '12.5px',
                  color: 'var(--text-primary)',
                  boxShadow: 'var(--shadow-popover)',
                }}
                formatter={(value: number, name: string) => [
                  formatINR(value * 100),
                  name === 'billedRupees' ? 'Billed' : 'Collected',
                ]}
              />
              <Bar dataKey="billedRupees" name="billedRupees" fill="#a8a29e" radius={[5, 5, 0, 0]} maxBarSize={28} />
              <Bar dataKey="collectedRupees" name="collectedRupees" fill="#c2410c" radius={[5, 5, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="overflow-x-auto rounded-[10px] border border-[var(--border-default)]">
          <table className="w-full text-left border-collapse text-[12.5px]">
            <thead>
              <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)]/60 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                <th className="py-2.5 px-3.5">Month</th>
                <th className="py-2.5 px-3 text-right">Videos Completed</th>
                <th className="py-2.5 px-3 text-right">Billed</th>
                <th className="py-2.5 px-3 text-right">Received</th>
                <th className="py-2.5 px-3.5 text-right">Pending</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)]">
              {report.monthly.map((m) => (
                <tr key={m.monthKey} className="hover:bg-[var(--bg-hover)] transition-colors">
                  <td className="py-2.5 px-3.5 font-medium text-[var(--text-primary)]">{m.label}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-[var(--text-secondary)]">{m.videosCompleted}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-[var(--text-secondary)]">{formatINR(m.billedPaise, { compact: true })}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-[var(--status-success-text)] font-medium">{formatINR(m.collectedPaise, { compact: true })}</td>
                  <td className="py-2.5 px-3.5 text-right tabular-nums text-[var(--text-primary)]">{formatINR(m.pendingPaise, { compact: true })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Client-wise Revenue Report */}
      <section className="card-surface overflow-hidden">
        <div className="border-b border-[var(--border-default)] px-5 py-3.5 flex items-center gap-2">
          <VectorClientsGroup className="h-4 w-4 text-[var(--accent-primary)]" />
          <h2 className="text-[14.5px] font-semibold text-[var(--text-primary)]">Client Report</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[var(--border-default)] bg-[var(--bg-subtle)]/60 text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                <th className="px-5 py-2.5">Client / Channel</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Videos</th>
                <th className="px-3 py-2.5 text-right">Published</th>
                <th className="px-3 py-2.5 text-right">Billed</th>
                <th className="px-3 py-2.5 text-right">Collected</th>
                <th className="px-5 py-2.5 text-right">Pending</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)]">
              {report.clients.rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-[var(--text-muted)]">
                    No client records match the current filter.
                  </td>
                </tr>
              ) : (
                report.clients.rows.map((row) => (
                  <tr key={row.client.id} className="hover:bg-[var(--bg-hover)] transition-colors">
                    <td className="px-5 py-3">
                      <Link to={`/clients/${row.client.id}`} className="font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] hover:underline">
                        {row.client.channelName}
                      </Link>
                      <p className="text-[11.5px] text-[var(--text-muted)]">{row.client.name}</p>
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={row.client.accountStatus === 'active' ? 'success' : 'neutral'}>
                        {row.client.accountStatus}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums text-[var(--text-secondary)]">{row.videosReceived}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-[var(--text-secondary)]">{row.videosPublished}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-[var(--text-secondary)]">{formatINR(row.billedPaise, { compact: true })}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-[var(--status-success-text)] font-medium">{formatINR(row.collectedPaise, { compact: true })}</td>
                    <td className="px-5 py-3 text-right tabular-nums font-semibold text-[var(--text-primary)]">{formatINR(row.pendingPaise, { compact: true })}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
