import { cn } from '../../lib/cn';

export type BadgeTone = 'neutral' | 'info' | 'warning' | 'success' | 'danger';

const toneStyles: Record<BadgeTone, { bg: string; text: string; dot: string }> = {
  neutral: {
    bg: 'var(--status-neutral-bg)',
    text: 'var(--status-neutral-text)',
    dot: 'var(--status-neutral-dot)',
  },
  info: {
    bg: 'var(--status-info-bg)',
    text: 'var(--status-info-text)',
    dot: 'var(--status-info-dot)',
  },
  warning: {
    bg: 'var(--status-warning-bg)',
    text: 'var(--status-warning-text)',
    dot: 'var(--status-warning-dot)',
  },
  success: {
    bg: 'var(--status-success-bg)',
    text: 'var(--status-success-text)',
    dot: 'var(--status-success-dot)',
  },
  danger: {
    bg: 'var(--status-danger-bg)',
    text: 'var(--status-danger-text)',
    dot: 'var(--status-danger-dot)',
  },
};

export function Badge({
  tone = 'neutral',
  dot = true,
  className,
  children,
}: {
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const s = toneStyles[tone];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium whitespace-nowrap leading-5',
        className,
      )}
      style={{ backgroundColor: s.bg, color: s.text }}
    >
      {dot && (
        <span
          className="h-1.5 w-1.5 rounded-full shrink-0"
          style={{ backgroundColor: s.dot }}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}
