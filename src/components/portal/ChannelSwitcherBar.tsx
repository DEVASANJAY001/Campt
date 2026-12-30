import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Layers } from 'lucide-react';
import type { LinkedChannelSummary } from '../../store/clientPortalStore';
import { formatINR } from '../../lib/money';
import { cn } from '../../lib/cn';

interface ChannelSwitcherBarProps {
  channels: LinkedChannelSummary[];
  activeClientId: string | null;
  onSelect: (clientId: string) => void;
}

/**
 * Multi-channel switcher & combined overview:
 * - Mobile/Tablet (< lg): compact dropdown + combined totals.
 * - Desktop (lg+): 1-click channel tabs (avoiding duplicate dropdown next to sidebar) + combined totals.
 */
export function ChannelSwitcherBar({
  channels,
  activeClientId,
  onSelect,
}: ChannelSwitcherBarProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (channels.length <= 1) return null;

  const active = channels.find((c) => c.clientId === activeClientId) ?? channels[0];
  const totalApprovals = channels.reduce((s, c) => s + c.pendingApprovals, 0);
  const totalDue = channels.reduce((s, c) => s + c.outstandingPaise, 0);

  return (
    <section
      aria-label="Channel switcher and summary"
      className="card-warm px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5"
    >
      {/* Mobile/Tablet: Custom Dropdown */}
      <div ref={wrapRef} className="relative min-w-0 flex-1 lg:hidden">
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-[42px] w-full items-center justify-between gap-2.5 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-left shadow-2xs transition-colors hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/20"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-[var(--accent-soft)] text-[var(--accent-primary)]">
              <Layers className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
            </span>
            <span className="truncate text-[13.5px] font-semibold text-[var(--text-primary)] leading-tight">
              {active.channelName}
            </span>
          </span>
          <span className="flex items-center gap-1.5 shrink-0">
            <span className="rounded-full bg-[var(--bg-subtle)] border border-[var(--border-default)] px-2 py-0.5 text-[10.5px] font-semibold tabular-nums text-[var(--text-secondary)]">
              {channels.length} channels
            </span>
            <ChevronDown
              className={cn(
                'h-4 w-4 text-[var(--text-muted)] transition-transform duration-150',
                open && 'rotate-180',
              )}
              aria-hidden="true"
            />
          </span>
        </button>

        {open && (
          <div
            role="listbox"
            aria-label="Select YouTube channel"
            className="popover-in absolute left-0 right-0 z-40 mt-1.5 overflow-hidden rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-surface)] divide-y divide-[var(--border-default)]"
          >
            {channels.map((ch) => {
              const selected = ch.clientId === active.clientId;
              return (
                <button
                  key={ch.clientId}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onSelect(ch.clientId);
                    setOpen(false);
                  }}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors',
                    selected ? 'bg-[var(--accent-soft)]/70' : 'hover:bg-[var(--bg-subtle)]/70',
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        'truncate text-[13px] font-semibold',
                        selected ? 'text-[var(--accent-soft-text)]' : 'text-[var(--text-primary)]',
                      )}
                    >
                      {ch.channelName}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-[var(--text-muted)] tabular-nums">
                      {ch.pendingApprovals} to approve · {formatINR(ch.outstandingPaise, { compact: true })} due
                    </p>
                  </div>
                  {selected && (
                    <Check className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" strokeWidth={2.2} aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Desktop: Handy 1-click channel pills */}
      <div className="hidden lg:flex items-center gap-1.5 flex-wrap min-w-0" role="tablist" aria-label="Switch YouTube channel">
        {channels.map((ch) => {
          const selected = ch.clientId === active.clientId;
          return (
            <button
              key={ch.clientId}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onSelect(ch.clientId)}
              className={cn(
                'inline-flex items-center gap-2 rounded-[9px] border px-3 py-1.5 text-[12.5px] font-medium transition-all duration-150 max-w-[260px]',
                selected
                  ? 'border-[var(--accent-primary)]/40 bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs font-semibold'
                  : 'border-transparent bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-primary)]',
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full shrink-0',
                  selected ? 'bg-[var(--accent-primary)]' : 'bg-[var(--border-strong)]',
                )}
                aria-hidden="true"
              />
              <span className="truncate">{ch.channelName}</span>
            </button>
          );
        })}
      </div>

      {/* Compact Combined Totals */}
      <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2 sm:gap-2.5 px-0.5 text-[12px] tabular-nums shrink-0">
        <span className="text-[var(--text-muted)] font-medium">
          All ({channels.length}):
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold',
            totalApprovals > 0
              ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]'
              : 'bg-[var(--status-info-bg)] text-[var(--status-info-text)]',
          )}
        >
          {totalApprovals} approval{totalApprovals === 1 ? '' : 's'}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--text-primary)]">
          <span className="font-normal text-[var(--text-muted)]">Unpaid</span>
          {formatINR(totalDue, { compact: true })}
        </span>
      </div>
    </section>
  );
}
