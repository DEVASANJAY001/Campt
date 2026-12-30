import type { LucideIcon } from 'lucide-react';
import { Button } from './Button';

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[14px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-warm-tint)]/65 px-6 py-11 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--accent-primary)] shadow-xs">
        <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      </div>
      <p className="mt-3.5 text-[15px] font-semibold text-[var(--text-primary)]">{title}</p>
      <p className="mt-1 max-w-sm text-[13px] text-[var(--text-secondary)] leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <Button variant="primary" size="sm" className="mt-4" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
