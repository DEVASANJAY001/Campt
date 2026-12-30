import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';

const TONE_ICON_STYLES: Record<'default' | 'success' | 'warning' | 'danger', string> = {
  default: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-default)]',
  success: 'bg-[var(--status-success-bg)]/60 text-[var(--status-success-text)] border-[#16a34a]/20',
  warning: 'bg-[var(--status-warning-bg)]/65 text-[var(--status-warning-text)] border-[#d97706]/20',
  danger: 'bg-[var(--status-danger-bg)]/65 text-[var(--status-danger-text)] border-[#dc2626]/20',
};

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
  const iconStyle = TONE_ICON_STYLES[tone];

  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'card-surface p-4 text-left flex flex-col justify-between gap-3 w-full',
        onClick && 'card-interactive hover:bg-[var(--bg-hover)]',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[12.5px] font-medium text-[var(--text-secondary)] leading-snug">{label}</p>
        <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border transition-colors', iconStyle)}>
          <Icon className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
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
