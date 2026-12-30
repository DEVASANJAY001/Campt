import { useNavigate } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import type { ProductionStagePoint } from '../../store/selectors';

export function ProductionChart({ data }: { data: ProductionStagePoint[] }) {
  const navigate = useNavigate();
  const total = data.reduce((sum, d) => sum + d.count, 0);

  return (
    <section className="card-surface p-5 flex flex-col" aria-label="Video production status chart">
      <div className="mb-4">
        <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">Production Pipeline</h2>
        <p className="text-[12.5px] text-[var(--text-muted)] mt-0.5 tabular-nums">
          {total} {total === 1 ? 'video' : 'videos'} across 8 workflow stages · Click a bar to inspect
        </p>
      </div>

      {total === 0 ? (
        <div className="flex h-[250px] items-center justify-center rounded-[8px] border border-dashed border-[var(--border-default)] text-[13px] text-[var(--text-muted)]">
          No videos logged yet. Use “Add Video” to track production.
        </div>
      ) : (
        <div className="h-[250px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 0, right: 16, left: 6, bottom: 0 }}
            >
              <XAxis
                type="number"
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11.5, fill: 'var(--chart-axis)' }}
              />
              <YAxis
                type="category"
                dataKey="label"
                width={76}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 12, fill: 'var(--text-secondary)' }}
              />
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
                formatter={(val: number) => [`${val} videos`, 'Count']}
              />
              <Bar
                dataKey="count"
                radius={[0, 5, 5, 0]}
                barSize={16}
                onClick={(entry) => {
                  if (entry?.status) navigate(`/videos?status=${entry.status}`);
                }}
                className="cursor-pointer"
              >
                {data.map((entry) => (
                  <Cell key={entry.status} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
