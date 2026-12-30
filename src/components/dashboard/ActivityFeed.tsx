import { Activity, CreditCard, Settings, Tags } from 'lucide-react';
import {
  VectorClientsGroup,
  VectorFilmCut,
  VectorInvoiceRupee,
} from '../brand/StudioIcons';
import { formatRelativeTime } from '../../lib/dates';
import type { ActivityLog } from '../../types/domain';

const ENTITY_ICON: Record<ActivityLog['entityType'], typeof Activity> = {
  client: VectorClientsGroup as unknown as typeof Activity,
  video: VectorFilmCut as unknown as typeof Activity,
  invoice: VectorInvoiceRupee as unknown as typeof Activity,
  payment: CreditCard,
  service: Tags,
  settings: Settings,
};

export function ActivityFeed({ logs }: { logs: ActivityLog[] }) {
  return (
    <section className="card-surface flex flex-col">
      <div className="flex items-center gap-2 border-b border-[var(--border-default)] px-5 py-3.5">
        <Activity className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
        <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">Recent Activity</h2>
      </div>

      {logs.length === 0 ? (
        <div className="px-5 py-8 text-center text-[13px] text-[var(--text-muted)]">
          Activity will appear here as you add clients, videos, invoices, and payments.
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border-default)]">
          {logs.slice(0, 7).map((entry) => {
            const Icon = ENTITY_ICON[entry.entityType] ?? Activity;
            return (
              <li key={entry.id} className="flex items-start gap-3 px-5 py-3">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--bg-warm-tint)] border border-[var(--border-default)] text-[var(--accent-primary)]">
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] text-[var(--text-primary)] leading-snug">
                    <span className="font-medium">{entry.action}</span>{' '}
                    <span className="text-[var(--text-secondary)]">· {entry.entityLabel}</span>
                  </p>
                  <p className="mt-0.5 text-[12px] text-[var(--text-muted)] leading-snug">
                    {entry.details}
                  </p>
                </div>
                <span className="shrink-0 text-[11.5px] text-[var(--text-muted)] tabular-nums whitespace-nowrap">
                  {formatRelativeTime(entry.createdAt)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
