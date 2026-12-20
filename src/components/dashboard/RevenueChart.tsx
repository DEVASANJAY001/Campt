import { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { formatINR, formatINRShort } from '../../lib/money';
import type { MonthlyRevenuePoint } from '../../store/selectors';

export function RevenueChart({ data }: { data: MonthlyRevenuePoint[] }) {
  const [showBilled, setShowBilled] = useState(true);
  const [showCollected, setShowCollected] = useState(true);

  const hasData = data.some((p) => p.billedPaise > 0 || p.collectedPaise > 0);
  const totalCollected = data.reduce((sum, p) => sum + p.collectedPaise, 0);

  return (
    <section className="card-surface p-5 flex flex-col" aria-label="Monthly revenue chart">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">Monthly Revenue</h2>
          <p className="text-[12.5px] text-[var(--text-muted)] mt-0.5 tabular-nums">
            Last 6 months · {formatINR(totalCollected, { compact: true })} collected
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBilled((v) => !v)}
            aria-pressed={showBilled}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-default)] px-2.5 py-1 text-[11.5px] font-medium transition-opacity"
            style={{ opacity: showBilled ? 1 : 0.45 }}
          >
            <span className="h-2 w-2 rounded-full bg-[#94a3b8]" aria-hidden="true" />
            Billed
          </button>
          <button
            type="button"
            onClick={() => setShowCollected((v) => !v)}
            aria-pressed={showCollected}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-default)] px-2.5 py-1 text-[11.5px] font-medium transition-opacity"
            style={{ opacity: showCollected ? 1 : 0.45 }}
          >
            <span className="h-2 w-2 rounded-full bg-[#2563eb]" aria-hidden="true" />
            Collected
          </button>
        </div>
      </div>

      {!hasData ? (
        <div className="flex h-[250px] items-center justify-center rounded-[8px] border border-dashed border-[var(--border-default)] text-[13px] text-[var(--text-muted)]">
          No revenue recorded yet. Create an invoice or record a payment to populate this chart.
        </div>
      ) : (
        <div className="h-[250px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 12, fill: 'var(--chart-axis)' }}
                dy={6}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11.5, fill: 'var(--chart-axis)' }}
                tickFormatter={(val: number) => formatINRShort(val * 100)}
              />
              <Tooltip
                cursor={{ fill: 'var(--bg-subtle)', opacity: 0.6 }}
                contentStyle={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-default)',
                  borderRadius: '8px',
                  fontSize: '12.5px',
                  color: 'var(--text-primary)',
                  boxShadow: '0 8px 24px rgba(15,23,42,0.12)',
                }}
                formatter={(value: number, name: string) => [
                  formatINR(value * 100),
                  name === 'billedRupees' ? 'Billed' : 'Collected',
                ]}
              />
              {showBilled && (
                <Bar
                  dataKey="billedRupees"
                  name="billedRupees"
                  fill="#94a3b8"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              )}
              {showCollected && (
                <Bar
                  dataKey="collectedRupees"
                  name="collectedRupees"
                  fill="#2563eb"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
