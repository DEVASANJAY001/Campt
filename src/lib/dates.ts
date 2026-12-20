import { format, isBefore, parseISO, startOfDay, differenceInCalendarDays } from 'date-fns';

export function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function currentMonthKey(): string {
  return format(new Date(), 'yyyy-MM');
}

export function formatDateIN(isoDate?: string): string {
  if (!isoDate) return '—';
  try {
    return format(parseISO(isoDate), 'dd MMM yyyy');
  } catch {
    return isoDate;
  }
}

export function formatShortDateIN(isoDate?: string): string {
  if (!isoDate) return '—';
  try {
    return format(parseISO(isoDate), 'dd MMM');
  } catch {
    return isoDate;
  }
}

export function formatMonthLabel(monthKey: string): string {
  try {
    return format(parseISO(`${monthKey}-01`), 'MMM yyyy');
  } catch {
    return monthKey;
  }
}

export function formatMonthShort(monthKey: string): string {
  try {
    return format(parseISO(`${monthKey}-01`), 'MMM');
  } catch {
    return monthKey;
  }
}

export function formatRelativeTime(isoTimestamp: string): string {
  const diffMs = Date.now() - new Date(isoTimestamp).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatShortDateIN(isoTimestamp);
}

export function getDeadlineBadge(deadlineIso: string): { label: string; isOverdue: boolean; isSoon: boolean } {
  const days = differenceInCalendarDays(startOfDay(parseISO(deadlineIso)), startOfDay(new Date()));
  if (days < 0) return { label: `${Math.abs(days)}d overdue`, isOverdue: true, isSoon: false };
  if (days === 0) return { label: 'Due today', isOverdue: false, isSoon: true };
  if (days === 1) return { label: 'Tomorrow', isOverdue: false, isSoon: true };
  if (days <= 3) return { label: `In ${days} days`, isOverdue: false, isSoon: true };
  return { label: formatShortDateIN(deadlineIso), isOverdue: false, isSoon: false };
}

export function isDateOverdue(isoDate: string): boolean {
  try {
    return isBefore(startOfDay(parseISO(isoDate)), startOfDay(new Date()));
  } catch {
    return false;
  }
}
