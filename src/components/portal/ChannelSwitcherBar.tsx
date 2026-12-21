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
 * Compact, space-efficient multi-channel switcher & combined overview.
 * - Mobile: single crisp dropdown + inline totals (zero stacked card bloat).
 * - Desktop: tight dropdown + quick-glance combined approvals & unpaid INR totals.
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
      className="card-surface px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
    >
      {/* Left: Clean Custom Dropdown */}
      <div ref={wrapRef} className="relative min-w-0 flex-1 sm:max-w-md">
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="flex h-10 w-full items-center justify-between gap-2.5 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/50 px-3 text-left transition-colors hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/20"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Layers className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" strokeWidth={1.7} aria-hidden="true" />
            <span className="truncate text-[13.5px] font-semibold text-[var(--text-primary)]">
              {active.channelName}
            </span>
          </span>
          <span className="flex items-center gap-1.5 shrink-0">
            <span className="rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] px-1.5 py-0.5 text-[10.5px] font-medium tabular-nums text-[var(--text-muted)]">
              {channels.length}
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
            className="absolute left-0 right-0 z-40 mt-1.5 overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-xl divide-y divide-[var(--border-default)]"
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
                    selected ? 'bg-[var(--accent-soft)]/55' : 'hover:bg-[var(--bg-subtle)]/70',
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
                      {ch.channelName}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-[var(--text-muted)] tabular-nums">
                      {ch.pendingApprovals} to approve · {formatINR(ch.outstandingPaise, { compact: true })} due
                    </p>
                  </div>
                  {selected && (
                    <Check className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" strokeWidth={2} aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: Compact Single-Line Combined Totals */}
      <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 px-0.5 text-[12px] tabular-nums shrink-0">
        <div className="flex items-center gap-1.5">
          <span className="text-[var(--text-muted)]">All ({channels.length}):</span>
          <span
            className={cn(
              'font-semibold',
              totalApprovals > 0 ? 'text-[var(--status-warning-text)]' : 'text-[var(--text-primary)]',
            )}
          >
            {totalApprovals} approval{totalApprovals === 1 ? '' : 's'}
          </span>
        </div>
        <span className="h-3.5 w-px bg-[var(--border-default)]" aria-hidden="true" />
        <div className="flex items-center gap-1">
          <span className="text-[var(--text-muted)]">Unpaid:</span>
          <span className="font-semibold text-[var(--text-primary)]">
            {formatINR(totalDue, { compact: true })}
          </span>
        </div>
      </div>
    </section>
  );
}
