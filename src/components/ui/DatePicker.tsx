import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isValid,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '../../lib/cn';

interface DatePickerProps {
  id?: string;
  value: string; // YYYY-MM-DD or ''
  onChange: (isoDate: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  error?: boolean;
  className?: string;
  'aria-label'?: string;
}

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

function parseSafe(iso: string): Date | null {
  if (!iso) return null;
  try {
    const d = parseISO(iso);
    return isValid(d) ? d : null;
  } catch {
    return null;
  }
}

export function DatePicker({
  id,
  value,
  onChange,
  placeholder = 'Select date',
  required,
  disabled,
  error,
  className,
  'aria-label': ariaLabel,
}: DatePickerProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const selectedDate = parseSafe(value);
  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState<Date>(() => selectedDate ?? new Date());
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 288,
  });

  useEffect(() => {
    if (open) {
      setViewMonth(parseSafe(value) ?? new Date());
    }
  }, [open, value]);

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const popW = Math.min(296, window.innerWidth - 16);
    const estH = 356;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow >= estH || rect.top < estH
        ? Math.min(rect.bottom + 6, window.innerHeight - estH - 8)
        : Math.max(8, rect.top - estH - 6);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - popW - 8));
    setCoords({ top, left, width: popW });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);

  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(viewMonth), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(viewMonth), { weekStartsOn: 1 });
    const days: Date[] = [];
    let d = start;
    while (d <= end) {
      days.push(d);
      d = addDays(d, 1);
    }
    return days;
  }, [viewMonth]);

  const pickDate = (d: Date) => {
    onChange(format(d, 'yyyy-MM-dd'));
    setOpen(false);
    triggerRef.current?.focus();
  };

  const today = new Date();

  return (
    <>
      <div className={cn('relative w-full', className)}>
        <button
          ref={triggerRef}
          id={id}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-invalid={error || undefined}
          onClick={() => setOpen((o) => !o)}
          className={cn(
            'flex h-9 w-full items-center justify-between gap-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-left text-[13.5px] transition-colors hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/20 disabled:opacity-50',
            error && 'border-[#dc2626] focus:border-[#dc2626] focus:ring-[#dc2626]/20',
            selectedDate ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]',
          )}
        >
          <span className="truncate tabular-nums">
            {selectedDate ? format(selectedDate, 'dd MMM yyyy') : placeholder}
          </span>
          <span className="flex items-center gap-1 shrink-0">
            {!required && selectedDate && !disabled && (
              <span
                role="button"
                tabIndex={-1}
                aria-label="Clear date"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange('');
                }}
                className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </span>
            )}
            <CalendarIcon className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.65} aria-hidden="true" />
          </span>
        </button>
      </div>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Choose date"
            style={{ top: coords.top, left: coords.left, width: coords.width }}
            className="fixed z-[90] rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 shadow-2xl"
          >
            {/* Month Header */}
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setViewMonth((m) => subMonths(m, 1))}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <span className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                {format(viewMonth, 'MMMM yyyy')}
              </span>

              <button
                type="button"
                aria-label="Next month"
                onClick={() => setViewMonth((m) => addMonths(m, 1))}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Weekday labels */}
            <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              {WEEKDAYS.map((w) => (
                <div key={w} className="py-1">
                  {w}
                </div>
              ))}
            </div>

            {/* Days grid */}
            <div className="grid grid-cols-7 gap-0.5">
              {calendarDays.map((day) => {
                const inMonth = isSameMonth(day, viewMonth);
                const isSelected = selectedDate ? isSameDay(day, selectedDate) : false;
                const isToday = isSameDay(day, today);
                return (
                  <button
                    key={day.toISOString()}
                    type="button"
                    onClick={() => pickDate(day)}
                    className={cn(
                      'inline-flex h-8 w-full items-center justify-center rounded-[7px] text-[12.5px] tabular-nums transition-colors',
                      isSelected
                        ? 'bg-[var(--accent-primary)] font-semibold text-white'
                        : isToday
                          ? 'border border-[var(--accent-primary)] font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-soft)]'
                          : inMonth
                            ? 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                            : 'text-[var(--text-muted)]/55 hover:bg-[var(--bg-subtle)]/60',
                    )}
                  >
                    {format(day, 'd')}
                  </button>
                );
              })}
            </div>

            {/* Quick-pick friendly buttons */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-[var(--border-default)] pt-2.5">
              <div className="flex items-center gap-1">
                {[
                  { label: 'Today', d: today },
                  { label: 'Tomorrow', d: addDays(today, 1) },
                  { label: '+3d', d: addDays(today, 3) },
                  { label: '+7d', d: addDays(today, 7) },
                ].map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => pickDate(q.d)}
                    className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/60 px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-soft-text)] transition-colors"
                  >
                    {q.label}
                  </button>
                ))}
              </div>
              {!required && (
                <button
                  type="button"
                  onClick={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

interface MonthPickerProps {
  id?: string;
  value: string; // YYYY-MM or ''
  onChange: (monthKey: string) => void;
  placeholder?: string;
  className?: string;
  'aria-label'?: string;
}

export function MonthPicker({
  id,
  value,
  onChange,
  placeholder = 'All months',
  className,
  'aria-label': ariaLabel,
}: MonthPickerProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const parsedYear = value && /^\d{4}-\d{2}$/.test(value) ? Number(value.slice(0, 4)) : new Date().getFullYear();
  const parsedMonth = value && /^\d{4}-\d{2}$/.test(value) ? Number(value.slice(5, 7)) - 1 : -1;

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(parsedYear);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 252 });

  useEffect(() => {
    if (open) setViewYear(parsedYear);
  }, [open, parsedYear]);

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const popW = Math.min(256, window.innerWidth - 16);
    const estH = 248;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow >= estH || rect.top < estH
        ? Math.min(rect.bottom + 6, window.innerHeight - estH - 8)
        : Math.max(8, rect.top - estH - 6);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - popW - 8));
    setCoords({ top, left, width: popW });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);

  const now = new Date();
  const displayLabel =
    parsedMonth >= 0 ? `${MONTH_LABELS[parsedMonth]} ${parsedYear}` : placeholder;

  return (
    <>
      <div className={cn('relative w-full', className)}>
        <button
          ref={triggerRef}
          id={id}
          type="button"
          aria-label={ariaLabel}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className={cn(
            'flex h-9 w-full items-center justify-between gap-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-left text-[12.5px] transition-colors hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/20',
            parsedMonth >= 0 ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]',
          )}
        >
          <span className="truncate tabular-nums">{displayLabel}</span>
          <span className="flex items-center gap-1 shrink-0">
            {parsedMonth >= 0 && (
              <span
                role="button"
                tabIndex={-1}
                aria-label="Clear month"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange('');
                }}
                className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </span>
            )}
            <CalendarIcon className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.65} aria-hidden="true" />
          </span>
        </button>
      </div>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Choose billing month"
            style={{ top: coords.top, left: coords.left, width: coords.width }}
            className="fixed z-[90] rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 shadow-2xl"
          >
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="Previous year"
                onClick={() => setViewYear((y) => y - 1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="text-[13.5px] font-semibold tabular-nums text-[var(--text-primary)]">{viewYear}</span>
              <button
                type="button"
                aria-label="Next year"
                onClick={() => setViewYear((y) => y + 1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {MONTH_LABELS.map((m, idx) => {
                const isSelected = viewYear === parsedYear && idx === parsedMonth;
                const isCurrent = viewYear === now.getFullYear() && idx === now.getMonth();
                const key = `${viewYear}-${String(idx + 1).padStart(2, '0')}`;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      onChange(key);
                      setOpen(false);
                      triggerRef.current?.focus();
                    }}
                    className={cn(
                      'h-8 rounded-[7px] text-[12.5px] font-medium transition-colors',
                      isSelected
                        ? 'bg-[var(--accent-primary)] text-white'
                        : isCurrent
                          ? 'border border-[var(--accent-primary)] text-[var(--accent-primary)] hover:bg-[var(--accent-soft)]'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]',
                    )}
                  >
                    {m}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 flex items-center justify-between border-t border-[var(--border-default)] pt-2">
              <button
                type="button"
                onClick={() => {
                  onChange(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
                className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/60 px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-soft-text)]"
              >
                This month
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:underline"
              >
                Clear
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
