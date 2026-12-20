import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';

export function KpiCard({
  label,
  value,
  subtext,
  icon: Icon,
  tone = 'default',
  onClick,
}: {
  label: string;
  value: string;
  subtext?: string;
  icon: LucideIcon;
  tone?: 'default' | 'success' | 'warning' | 'danger';
  onClick?: () => void;
}) {
  const iconStyles: Record<string, string> = {
    default: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
    success: 'bg-[var(--status-success-bg)] text-[var(--status-success-text)]',
    warning: 'bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]',
    danger: 'bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]',
  };

  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'card-surface p-4 text-left flex flex-col justify-between gap-3 w-full transition-colors duration-150',
        onClick && 'hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[12.5px] font-medium text-[var(--text-secondary)] leading-snug">{label}</p>
        <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px]', iconStyles[tone])}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </div>
      </div>
      <div>
        <p className="text-[24px] font-semibold tracking-[-0.02em] text-[var(--text-primary)] tabular-nums leading-tight">
          {value}
        </p>
        {subtext && <p className="mt-1 text-[12px] text-[var(--text-muted)] leading-snug">{subtext}</p>}
      </div>
    </Comp>
  );
}
