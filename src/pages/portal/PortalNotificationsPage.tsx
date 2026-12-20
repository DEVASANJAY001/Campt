import { Link } from 'react-router-dom';
import { Bell, CheckCheck, ArrowRight } from 'lucide-react';
import { useClientPortal } from '../../store/clientPortalStore';
import { markClientNotificationRead } from '../../services/clientPortalService';
import { formatRelativeTime } from '../../lib/dates';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { useToast } from '../../components/ui/Toast';
import { cn } from '../../lib/cn';

export function PortalNotificationsPage() {
  const { notifications, loading, error } = useClientPortal();
  const { pushToast } = useToast();

  if (loading) {
    return <p className="py-12 text-center text-[13.5px] text-[var(--text-muted)]">Loading notifications...</p>;
  }
  if (error) {
    return (
      <div role="alert" className="rounded-[9px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] p-4 text-[13px] text-[var(--status-danger-text)]">
        {error}
      </div>
    );
  }

  const unread = notifications.filter((n) => !n.isRead);

  const handleMarkRead = async (id: string) => {
    try {
      await markClientNotificationRead(id);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to mark as read.', 'error');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await Promise.all(unread.map((n) => markClientNotificationRead(n.id)));
      pushToast('All notifications marked as read.');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update notifications.', 'error');
    }
  };

  if (notifications.length === 0) {
    return (
      <EmptyState
        icon={Bell}
        title="You're all caught up"
        description="Status updates, approval requests, upload schedules, invoices, and payment confirmations appear here."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-[var(--text-muted)]">
          {unread.length} unread of {notifications.length} total
        </p>
        {unread.length > 0 && (
          <Button variant="secondary" size="sm" onClick={() => void handleMarkAllRead()}>
            <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Mark all read
          </Button>
        )}
      </div>

      <div className="card-surface divide-y divide-[var(--border-default)]">
        {notifications.map((n) => (
          <div
            key={n.id}
            className={cn(
              'px-5 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 transition-colors',
              !n.isRead && 'bg-[var(--accent-soft)]/30',
            )}
          >
            <div className="flex items-start gap-3 min-w-0">
              <span
                className={cn(
                  'mt-1.5 h-2 w-2 rounded-full shrink-0',
                  n.isRead ? 'bg-[var(--border-default)]' : 'bg-[var(--accent-primary)]',
                )}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-[var(--text-primary)]">{n.title}</p>
                <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">{n.message}</p>
                <p className="mt-1 text-[11.5px] text-[var(--text-muted)] tabular-nums">{formatRelativeTime(n.createdAt)}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 pl-5 sm:pl-0">
              {!n.isRead && (
                <Button variant="ghost" size="sm" onClick={() => void handleMarkRead(n.id)}>
                  Mark read
                </Button>
              )}
              {n.linkPath && (
                <Link to={n.linkPath} onClick={() => { if (!n.isRead) void handleMarkRead(n.id); }}>
                  <Button variant="secondary" size="sm">
                    Open <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
