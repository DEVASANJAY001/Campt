import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from 'date-fns';
import { CalendarDays, ChevronLeft, ChevronRight, Send } from 'lucide-react';
import { VectorScheduleCal } from '../../components/brand/StudioIcons';
import { useClientPortal } from '../../store/clientPortalStore';
import { useAuthRole } from '../../store/authRoleStore';
import { submitScheduleChangeRequest } from '../../services/clientPortalService';
import { formatDateIN, todayISO } from '../../lib/dates';
import { VIDEO_STATUS_META, type Video } from '../../types/domain';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { FieldWrapper, TextArea } from '../../components/ui/FormField';
import { DatePicker } from '../../components/ui/DatePicker';
import { PageSkeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../components/ui/Toast';
import { cn } from '../../lib/cn';

type CalView = 'month' | 'week' | 'upcoming';

interface CalEvent {
  id: string;
  video: Video;
  date: string;
  kind: 'deadline' | 'review' | 'scheduled' | 'published';
  label: string;
  tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger';
}

export function PortalCalendarPage() {
  const { videos, scheduleChangeRequests, loading, error } = useClientPortal();
  const { clientId, firebaseUser } = useAuthRole();
  const { pushToast } = useToast();

  const [view, setView] = useState<CalView>('month');
  const [cursor, setCursor] = useState<Date>(() => new Date());
  const [reqVideo, setReqVideo] = useState<Video | null>(null);
  const [reqDate, setReqDate] = useState(todayISO());
  const [reqReason, setReqReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const events = useMemo<CalEvent[]>(() => {
    const out: CalEvent[] = [];
    for (const v of videos) {
      if (v.deadline && v.status !== 'published' && v.status !== 'scheduled') {
        out.push({
          id: `${v.id}-dl`,
          video: v,
          date: v.deadline,
          kind: v.status === 'awaiting_approval' ? 'review' : 'deadline',
          label: v.status === 'awaiting_approval' ? 'Review due' : 'Edit due',
          tone: v.status === 'awaiting_approval' ? 'warning' : 'neutral',
        });
      }
      if (v.scheduledPublishDate && v.status === 'scheduled') {
        out.push({
          id: `${v.id}-sch`,
          video: v,
          date: v.scheduledPublishDate,
          kind: 'scheduled',
          label: v.scheduledTime ? `Upload ${v.scheduledTime}` : 'Scheduled upload',
          tone: 'info',
        });
      }
      if (v.publishedDate && v.status === 'published') {
        out.push({
          id: `${v.id}-pub`,
          video: v,
          date: v.publishedDate,
          kind: 'published',
          label: 'Published',
          tone: 'success',
        });
      }
    }
    return out.sort((a, b) => a.date.localeCompare(b.date));
  }, [videos]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return map;
  }, [events]);

  const monthDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 });
    const days: Date[] = [];
    let d = start;
    while (d <= end) {
      days.push(d);
      d = addDays(d, 1);
    }
    return days;
  }, [cursor]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(cursor, { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [cursor]);

  const upcomingEvents = useMemo(() => {
    const today = todayISO();
    return events.filter((ev) => ev.date >= today || ev.kind === 'review');
  }, [events]);

  const schedulableForRequest = videos.filter((v) => v.status === 'scheduled' || v.status === 'approved');

  const openRequestModal = (v: Video) => {
    setReqVideo(v);
    setReqDate(v.scheduledPublishDate || v.deadline || todayISO());
    setReqReason('');
  };

  const handleRequestSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reqVideo || !clientId || !firebaseUser) return;
    if (!reqDate || !reqReason.trim()) {
      pushToast('Enter a requested date and reason.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await submitScheduleChangeRequest({
        video: reqVideo,
        clientId,
        userUid: firebaseUser.uid,
        userEmail: firebaseUser.email ?? 'client',
        requestedDate: reqDate,
        reason: reqReason.trim(),
      });
      pushToast('Schedule change request sent to the studio team.');
      setReqVideo(null);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to send request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const navPrev = () => setCursor((d) => (view === 'week' ? subWeeks(d, 1) : subMonths(d, 1)));
  const navNext = () => setCursor((d) => (view === 'week' ? addWeeks(d, 1) : addMonths(d, 1)));

  if (loading) {
    return <PageSkeleton />;
  }
  if (error) {
    return (
      <div role="alert" className="rounded-[12px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] p-4 text-[13px] text-[var(--status-danger-text)]">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Toolbar */}
      <div className="card-surface p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {view !== 'upcoming' && (
            <div className="flex items-center gap-1.5 shrink-0">
              <Button variant="secondary" size="icon" onClick={navPrev} aria-label="Previous period">
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setCursor(new Date())}>
                Today
              </Button>
              <Button variant="secondary" size="icon" onClick={navNext} aria-label="Next period">
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          )}
          <h2 className="inline-flex items-center gap-2 ml-1 text-[16px] sm:text-[17px] font-semibold text-[var(--text-primary)] truncate">
            <VectorScheduleCal className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
            <span className="truncate">
              {view === 'upcoming'
                ? 'Upcoming Schedule'
                : view === 'week'
                  ? `${format(weekDays[0], 'dd MMM')} – ${format(weekDays[6], 'dd MMM yyyy')}`
                  : format(cursor, 'MMMM yyyy')}
            </span>
          </h2>
        </div>

        <div
          role="group"
          aria-label="Calendar view"
          className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-1 self-start sm:self-auto"
        >
          {([
            ['month', 'Month'],
            ['week', 'Week'],
            ['upcoming', 'Upcoming'],
          ] as [CalView, string][]).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => setView(id)}
              className={cn(
                'rounded-[7px] px-3 py-1.5 text-[12.5px] font-medium transition-colors',
                view === id
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Studio schedule request bar */}
      <div className="card-warm flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13px] text-[var(--text-secondary)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <VectorScheduleCal className="h-4 w-4" />
          </span>
          <span className="leading-snug">Upload dates are set by our studio. Need to adjust a slot?</span>
        </div>
        {schedulableForRequest.length > 0 && (
          <Button variant="secondary" size="sm" onClick={() => openRequestModal(schedulableForRequest[0])}>
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Request Date Change
          </Button>
        )}
      </div>

      {/* Calendar Views */}
      {view === 'month' && (
        <div className="card-surface overflow-x-auto">
          <div className="min-w-[680px]">
            <div className="grid grid-cols-7 border-b border-[var(--border-default)] bg-[var(--bg-warm-tint)]/75 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <div key={d} className="px-3 py-2.5 text-center">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-[var(--border-default)]">
              {monthDays.map((day) => {
                const key = format(day, 'yyyy-MM-dd');
                const dayEvents = eventsByDate.get(key) ?? [];
                const inMonth = isSameMonth(day, cursor);
                const isToday = isSameDay(day, new Date());
                return (
                  <div
                    key={key}
                    className={cn(
                      'min-h-[110px] p-2 align-top transition-colors',
                      !inMonth && 'bg-[var(--bg-subtle)]/45 opacity-60',
                      isToday && 'bg-[var(--bg-warm-tint)]/55',
                    )}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span
                        className={cn(
                          'inline-flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-medium tabular-nums',
                          isToday
                            ? 'bg-[var(--accent-primary)] text-white font-semibold'
                            : 'text-[var(--text-secondary)]',
                        )}
                      >
                        {format(day, 'd')}
                      </span>
                    </div>
                    <div className="space-y-1">
                      {dayEvents.slice(0, 3).map((ev) => (
                        <Link
                          key={ev.id}
                          to={`/portal/videos/${ev.video.id}`}
                          className={cn(
                            'block truncate rounded-[6px] px-1.5 py-1 text-[11.5px] font-medium transition-opacity hover:opacity-85',
                            ev.kind === 'published'
                              ? 'bg-[var(--status-success-bg)] text-[var(--status-success-text)]'
                              : ev.kind === 'scheduled'
                                ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                                : ev.kind === 'review'
                                  ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]'
                                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
                          )}
                          title={`${ev.video.title} — ${ev.label}`}
                        >
                          {ev.video.title}
                        </Link>
                      ))}
                      {dayEvents.length > 3 && (
                        <p className="px-1 text-[11px] font-medium text-[var(--text-muted)]">+{dayEvents.length - 3} more</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {view === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map((day) => {
            const key = format(day, 'yyyy-MM-dd');
            const dayEvents = eventsByDate.get(key) ?? [];
            const isToday = isSameDay(day, new Date());
            return (
              <div
                key={key}
                className={cn(
                  'card-surface p-3.5 flex flex-col gap-2.5 min-h-[152px]',
                  isToday && 'border-[var(--accent-primary)]/50 bg-[var(--bg-warm-tint)]/45',
                )}
              >
                <div className="flex items-baseline justify-between border-b border-[var(--border-default)] pb-2">
                  <span className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    {format(day, 'EEE')}
                  </span>
                  <span className={cn('text-[13.5px] font-semibold tabular-nums', isToday ? 'text-[var(--accent-primary)]' : 'text-[var(--text-primary)]')}>
                    {format(day, 'd MMM')}
                  </span>
                </div>
                {dayEvents.length === 0 ? (
                  <p className="text-[12px] text-[var(--text-muted)] pt-1">No events</p>
                ) : (
                  <div className="space-y-2">
                    {dayEvents.map((ev) => (
                      <Link
                        key={ev.id}
                        to={`/portal/videos/${ev.video.id}`}
                        className="card-interactive block rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-2.5"
                      >
                        <p className="text-[12.5px] font-medium text-[var(--text-primary)] line-clamp-2 leading-snug">
                          {ev.video.title}
                        </p>
                        <div className="mt-1.5">
                          <Badge tone={ev.tone} dot={false}>{ev.label}</Badge>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {view === 'upcoming' && (
        upcomingEvents.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="No upcoming dates scheduled"
            description="Deadlines, reviews, and upload dates will appear here."
          />
        ) : (
          <div className="card-surface divide-y divide-[var(--border-default)] overflow-hidden">
            {upcomingEvents.map((ev) => (
              <div
                key={ev.id}
                className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--bg-hover)]/60 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/portal/videos/${ev.video.id}`}
                      className="text-[14px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)] hover:underline truncate"
                    >
                      {ev.video.title}
                    </Link>
                    <Badge tone={VIDEO_STATUS_META[ev.video.status].tone} dot={false}>
                      {VIDEO_STATUS_META[ev.video.status].shortLabel}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[12.5px] text-[var(--text-muted)] tabular-nums">
                    {ev.label} · {formatDateIN(ev.date)}
                    {ev.video.timezone ? ` (${ev.video.timezone})` : ''}
                  </p>
                </div>
                {(ev.kind === 'scheduled' || ev.video.status === 'approved') && (
                  <Button variant="secondary" size="sm" onClick={() => openRequestModal(ev.video)} className="self-start sm:self-auto shrink-0">
                    Request Change
                  </Button>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {/* Existing Schedule Change Requests */}
      {scheduleChangeRequests.length > 0 && (
        <section className="card-surface overflow-hidden">
          <div className="border-b border-[var(--border-default)] bg-[var(--bg-warm-tint)]/55 px-4 sm:px-5 py-3.5 flex items-center gap-2">
            <VectorScheduleCal className="h-4 w-4 text-[var(--accent-primary)]" />
            <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)]">Schedule Change Requests</h3>
          </div>
          <div className="divide-y divide-[var(--border-default)]">
            {scheduleChangeRequests.map((req) => {
              const vid = videos.find((v) => v.id === req.videoId);
              return (
                <div key={req.id} className="px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-[13px]">
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--text-primary)]">{vid?.title ?? 'Video'}</p>
                    <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                      Requested: <span className="tabular-nums font-medium text-[var(--text-primary)]">{formatDateIN(req.requestedDate)}</span>
                      {req.currentDate ? ` (was ${formatDateIN(req.currentDate)})` : ''} — {req.reason}
                    </p>
                    {req.adminNote && (
                      <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">Studio note: {req.adminNote}</p>
                    )}
                  </div>
                  <Badge tone={req.status === 'approved' ? 'success' : req.status === 'declined' ? 'danger' : 'warning'}>
                    {req.status.charAt(0).toUpperCase() + req.status.slice(1)}
                  </Badge>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Request Schedule Change Modal */}
      <Modal
        open={Boolean(reqVideo)}
        onClose={() => setReqVideo(null)}
        title="Request Schedule Change"
        description={reqVideo ? `Video: ${reqVideo.title}` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setReqVideo(null)} disabled={submitting}>Cancel</Button>
            <Button variant="primary" type="submit" form="portal-sched-req-form" loading={submitting}>
              Send Request
            </Button>
          </>
        }
      >
        <form id="portal-sched-req-form" onSubmit={handleRequestSubmit} className="space-y-4">
          {schedulableForRequest.length > 1 && reqVideo && (
            <FieldWrapper id="req-video" label="Select Video" required>
              <select
                id="req-video"
                value={reqVideo.id}
                onChange={(e) => {
                  const found = schedulableForRequest.find((v) => v.id === e.target.value);
                  if (found) setReqVideo(found);
                }}
                className="w-full h-10 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-[13.5px] text-[var(--text-primary)]"
              >
                {schedulableForRequest.map((v) => (
                  <option key={v.id} value={v.id}>{v.title}</option>
                ))}
              </select>
            </FieldWrapper>
          )}
          <FieldWrapper id="req-date" label="Preferred Publish Date" required>
            <DatePicker id="req-date" required value={reqDate} onChange={setReqDate} />
          </FieldWrapper>
          <FieldWrapper id="req-reason" label="Reason / Notes" required>
            <TextArea
              id="req-reason"
              placeholder="Share why you'd like to move this upload date..."
              value={reqReason}
              onChange={(e) => setReqReason(e.target.value)}
              required
            />
          </FieldWrapper>
        </form>
      </Modal>
    </div>
  );
}
