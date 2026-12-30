import { cn } from '../../lib/cn';

interface StudioLogoMarkProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Bespoke FrameBill Studio vector mark:
 * rounded film-frame border with left sprocket notches and an inner play prism.
 */
export function StudioLogoMark({ size = 'md', className }: StudioLogoMarkProps) {
  const dims =
    size === 'sm'
      ? 'h-8 w-8 rounded-[9px]'
      : size === 'lg'
        ? 'h-11 w-11 rounded-[12px]'
        : 'h-9 w-9 rounded-[10px]';

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center bg-[var(--accent-primary)] text-white shadow-xs',
        dims,
        className,
      )}
      aria-hidden="true"
    >
      <svg viewBox="0 0 28 28" fill="none" className="h-[72%] w-[72%]">
        <rect x="3" y="5" width="22" height="18" rx="3.2" stroke="currentColor" strokeWidth="1.9" />
        <path d="M7.5 5.2V22.8" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.55" />
        <path
          d="M5.1 9.5H7.4M5.1 14H7.4M5.1 18.5H7.4"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path d="M13 10.2L19.5 14L13 17.8V10.2Z" fill="currentColor" />
      </svg>
    </span>
  );
}

interface StudioLogoProps {
  subtitle?: string;
  size?: 'sm' | 'md';
  tone?: 'auto' | 'light';
  className?: string;
}

export function StudioLogo({ subtitle, size = 'md', tone = 'auto', className }: StudioLogoProps) {
  const titleColor = tone === 'light' ? 'text-white' : 'text-[var(--text-primary)]';
  const subColor = tone === 'light' ? 'text-[var(--sidebar-text-muted)]' : 'text-[var(--text-muted)]';

  return (
    <div className={cn('flex items-center gap-2.5 min-w-0', className)}>
      <StudioLogoMark size={size} />
      <div className="min-w-0">
        <p
          className={cn(
            'truncate font-semibold tracking-[-0.02em] leading-tight',
            size === 'sm' ? 'text-[14px]' : 'text-[15px]',
            titleColor,
          )}
        >
          FrameBill<span className="font-normal opacity-75"> Studio</span>
        </p>
        {subtitle && (
          <p className={cn('truncate text-[11px] leading-tight mt-0.5', subColor)}>
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
