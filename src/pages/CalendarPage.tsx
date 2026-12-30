import { useMemo, useState, type DragEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  addDays,
  addMonths,
  format,
  isSameMonth,
  subDays,
} from 'date-fns';
import {
  ChevronLeft,
  ChevronRight,
  CalendarPlus,
  AlertTriangle,
  Clock,
  CheckCircle2,
  XCircle,
  GripVertical,
  CalendarDays,
  List,
  LayoutGrid,
  Columns3,
  Square,
  type LucideIcon,
} from 'lucide-react';
import { VectorScheduleCal } from '../components/brand/StudioIcons';
import { useDataStore } from '../store/dataStore';
import { selectClientMap } from '../store/selectors';
import { formatDateIN, formatShortDateIN, todayISO } from '../lib/dates';
import {
  buildCalendarEvents,
  buildUpcomingSchedules,
  CALENDAR_EVENT_META,
  detectScheduleConflicts,
  filterCalendarEvents,
  getMonthGridDays,
  getWeekDays,
  type CalendarEvent,
  type CalendarEventType,
  type ScheduleConflict,
} from '../lib/calendarRules';
import { VIDEO_STATUS_META, type Video, type VideoStatus } from '../types/domain';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { DatePicker } from '../components/ui/DatePicker';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FieldWrapper, TextInput } from '../components/ui/FormField';
import { ScheduleVideoModal } from '../components/modals/ScheduleVideoModal';
import { useToast } from '../components/ui/Toast';

type CalendarView = 'month' | 'week' | 'day' | 'agenda';

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function CalendarPage() {
  const { state, rescheduleVideo, cancelVideoSchedule, markVideoPublished } = useDataStore();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [view, setView] = useState<CalendarView>('month');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [selectedClientIds, setSelectedClientIds] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | VideoStatus>('all');
  const [eventTypeFilter, setEventTypeFilter] = useState<'all' | CalendarEventType>('all');
  const [minSpacingHours, setMinSpacingHours] = useState(24);

  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleVideoId, setScheduleVideoId] = useState<string | undefined>(undefined);
  const [scheduleDefaultDate, setScheduleDefaultDate] = useState<string | undefined>(undefined);

  const [draggedVideoId, setDraggedVideoId] = useState<string | null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);

  // Conflict confirmation state for drag-and-drop rescheduling
  const [pendingDrop, setPendingDrop] = useState<{
    video: Video;
    targetDate: string;
    conflicts: ScheduleConflict[];
  } | null>(null);
  const [dropReason, setDropReason] = useState('');
  const [dropBusy, setDropBusy] = useState(false);

  const [cancelTarget, setCancelTarget] = useState<Video | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);

  const [dayModalDate, setDayModalDate] = useState<string | null>(null);

  const clientMap = selectClientMap(state);
  const today = todayISO();

  const allEvents = useMemo(() => buildCalendarEvents(state.videos), [state.videos]);
  const events = useMemo(
    () =>
      filterCalendarEvents(allEvents, {
        selectedClientIds,
        statusFilter,
        eventTypeFilter,
      }),
    [allEvents, selectedClientIds, statusFilter, eventTypeFilter],
  );

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return map;
  }, [events]);

  const upcoming = useMemo(() => {
    const pool =
      selectedClientIds.length > 0
        ? state.videos.filter((v) => selectedClientIds.includes(v.clientId))
        : state.videos;
    return buildUpcomingSchedules(pool);
  }, [state.videos, selectedClientIds]);

  const monthDays = useMemo(() => getMonthGridDays(anchorDate), [anchorDate]);
  const weekDays = useMemo(() => getWeekDays(anchorDate), [anchorDate]);
  const anchorIso = format(anchorDate, 'yyyy-MM-dd');

  const toggleClient = (cid: string) => {
    setSelectedClientIds((prev) =>
      prev.includes(cid) ? prev.filter((id) => id !== cid) : [...prev, cid],
    );
  };

  const clearFilters = () => {
    setSelectedClientIds([]);
    setStatusFilter('all');
    setEventTypeFilter('all');
  };

  const goPrev = () => {
    if (view === 'month' || view === 'agenda') setAnchorDate((d) => addMonths(d, -1));
    else if (view === 'week') setAnchorDate((d) => subDays(d, 7));
    else setAnchorDate((d) => subDays(d, 1));
  };

  const goNext = () => {
    if (view === 'month' || view === 'agenda') setAnchorDate((d) => addMonths(d, 1));
    else if (view === 'week') setAnchorDate((d) => addDays(d, 7));
    else setAnchorDate((d) => addDays(d, 1));
  };

  const openScheduleModal = (videoId?: string, dateIso?: string) => {
    setScheduleVideoId(videoId);
    setScheduleDefaultDate(dateIso);
    setScheduleOpen(true);
  };

  const handleDragStart = (e: DragEvent<HTMLElement>, ev: CalendarEvent) => {
    if (!ev.draggable) return;
    setDraggedVideoId(ev.videoId);
    e.dataTransfer.setData('text/plain', ev.videoId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDateDrop = async (e: DragEvent<HTMLElement>, targetDate: string) => {
    e.preventDefault();
    const vidId = e.dataTransfer.getData('text/plain') || draggedVideoId;
    setDraggedVideoId(null);
    setDragOverDate(null);
    if (!vidId) return;

    const video = state.videos.find((v) => v.id === vidId);
    if (!video || video.scheduledPublishDate === targetDate) return;

    const conflicts = detectScheduleConflicts({
      video,
      targetDate,
      targetTime: video.scheduledTime || '18:00',
      allVideos: state.videos,
      minSpacingHours,
    });

    if (conflicts.length > 0) {
      setDropReason('');
      setPendingDrop({ video, targetDate, conflicts });
      return;
    }

    try {
      await rescheduleVideo({ videoId: video.id, newDate: targetDate });
      pushToast(`Rescheduled "${video.title}" to ${formatDateIN(targetDate)}.`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Reschedule failed and was reverted.', 'error');
    }
  };

  const confirmPendingDrop = async () => {
    if (!pendingDrop) return;
    setDropBusy(true);
    try {
      await rescheduleVideo({
        videoId: pendingDrop.video.id,
        newDate: pendingDrop.targetDate,
        conflictResolved: true,
        reason: dropReason.trim() || 'Confirmed drag-and-drop reschedule after reviewing warnings.',
      });
      pushToast(`Rescheduled "${pendingDrop.video.title}" to ${formatDateIN(pendingDrop.targetDate)}.`);
      setPendingDrop(null);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to reschedule.', 'error');
    } finally {
      setDropBusy(false);
    }
  };

  const confirmCancelSchedule = async () => {
    if (!cancelTarget) return;
    setCancelBusy(true);
    try {
      await cancelVideoSchedule(cancelTarget.id, 'Cancelled from Content Calendar.');
      pushToast(`Schedule cancelled for "${cancelTarget.title}". Video kept as Approved.`);
      setCancelTarget(null);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to cancel schedule.', 'error');
    } finally {
      setCancelBusy(false);
    }
  };

  const handlePublish = async (video: Video) => {
    try {
      await markVideoPublished(video.id);
      pushToast(`"${video.title}" marked as Published.`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to mark published.', 'error');
    }
  };

  const headerTitle =
    view === 'day'
      ? format(anchorDate, 'EEEE, dd MMMM yyyy')
      : view === 'week'
        ? `${format(weekDays[0], 'dd MMM')} – ${format(weekDays[6], 'dd MMM yyyy')}`
        : format(anchorDate, 'MMMM yyyy');

  const dayModalEvents = dayModalDate ? eventsByDate.get(dayModalDate) ?? [] : [];
  const hasFilters =
    selectedClientIds.length > 0 || statusFilter !== 'all' || eventTypeFilter !== 'all';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.07em] text-[var(--text-muted)]">
            Publishing Schedule
          </p>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
            Upload dates, conflict checks &amp; drag-to-reschedule.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => openScheduleModal(undefined, anchorIso)} className="shrink-0">
          <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
          Schedule Video
        </Button>
      </div>

      {/* Period & View Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-surface)]">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous period"
              className="inline-flex h-9 w-9 items-center justify-center hover:bg-[var(--bg-subtle)] rounded-l-[9px] transition-colors"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setAnchorDate(new Date())}
              className="h-9 px-3 text-[12.5px] font-medium border-x border-[var(--border-default)] hover:bg-[var(--bg-subtle)] transition-colors"
            >
              Today
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next period"
              className="inline-flex h-9 w-9 items-center justify-center hover:bg-[var(--bg-subtle)] rounded-r-[9px] transition-colors"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <h2 className="text-[16px] sm:text-[17px] font-semibold text-[var(--text-primary)] px-1">
            {headerTitle}
          </h2>

          <DatePicker
            aria-label="Jump to date"
            value={anchorIso}
            onChange={(val) => {
              if (val) setAnchorDate(new Date(`${val}T12:00:00`));
            }}
            className="w-[156px]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Calendar view mode"
            className="inline-flex rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-1"
          >
            {(
              [
                { id: 'month', label: 'Month', icon: LayoutGrid },
                { id: 'week', label: 'Week', icon: Columns3 },
                { id: 'day', label: 'Day', icon: Square },
                { id: 'agenda', label: 'Agenda', icon: List },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setView(opt.id)}
                  aria-pressed={view === opt.id}
                  className={`inline-flex items-center gap-1.5 rounded-[7px] px-2.5 py-1.5 text-[12.5px] font-medium transition-all duration-150 ${
                    view === opt.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Filters & Multi-Select Client Chips */}
      <div className="card-surface p-3.5 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by video status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | VideoStatus)}
            className="h-8 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
          >
            <option value="all">All Statuses</option>
            {(Object.keys(VIDEO_STATUS_META) as VideoStatus[])
              .sort((a, b) => VIDEO_STATUS_META[a].order - VIDEO_STATUS_META[b].order)
              .map((st) => (
                <option key={st} value={st}>
                  {VIDEO_STATUS_META[st].label}
                </option>
              ))}
          </select>

          <select
            aria-label="Filter by event type"
            value={eventTypeFilter}
            onChange={(e) => setEventTypeFilter(e.target.value as 'all' | CalendarEventType)}
            className="h-8 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
          >
            <option value="all">All Events</option>
            {(Object.keys(CALENDAR_EVENT_META) as CalendarEventType[]).map((t) => (
              <option key={t} value={t}>
                {CALENDAR_EVENT_META[t].label}
              </option>
            ))}
          </select>

          <select
            aria-label="Minimum upload spacing for conflict detection"
            value={minSpacingHours}
            onChange={(e) => setMinSpacingHours(Number(e.target.value))}
            className="h-8 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-[12px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors"
          >
            <option value={12}>Conflict spacing: 12h</option>
            <option value={24}>Conflict spacing: 24h</option>
            <option value={48}>Conflict spacing: 48h</option>
            <option value={0}>Spacing check off</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-[12px] font-medium text-[var(--accent-primary)] hover:underline px-1"
            >
              Clear filters
            </button>
          )}
        </div>

        {/* Multi-client filter chips */}
        {state.clients.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedClientIds([])}
              className={`rounded-full px-2.5 py-1 text-[11.5px] font-medium border transition-colors ${
                selectedClientIds.length === 0
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                  : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              All Clients
            </button>
            {state.clients.map((c) => {
              const active = selectedClientIds.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleClient(c.id)}
                  className={`rounded-full px-2.5 py-1 text-[11.5px] font-medium border transition-colors ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-soft-text)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {c.channelName}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Grid + Upcoming Schedules Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-9 space-y-3">
          {view === 'month' && (
            <div className="card-surface overflow-hidden">
              <div className="overflow-x-auto">
                <div className="min-w-[680px]">
                  <div className="grid grid-cols-7 border-b border-[var(--border-default)] bg-[var(--bg-subtle)]/60">
                    {WEEKDAY_LABELS.map((day) => (
                      <div
                        key={day}
                        className="px-2.5 py-2 text-[11.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]"
                      >
                        {day}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 divide-x divide-y divide-[var(--border-default)]">
                    {monthDays.map((dayObj) => {
                      const dateIso = format(dayObj, 'yyyy-MM-dd');
                      const inMonth = isSameMonth(dayObj, anchorDate);
                      const isToday = dateIso === today;
                      const dayEvents = eventsByDate.get(dateIso) ?? [];
                      const isDrop = dragOverDate === dateIso;

                      return (
                        <div
                          key={dateIso}
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (dragOverDate !== dateIso) setDragOverDate(dateIso);
                          }}
                          onDragLeave={() => {
                            if (dragOverDate === dateIso) setDragOverDate(null);
                          }}
                          onDrop={(e) => void handleDateDrop(e, dateIso)}
                          className={`min-h-[112px] p-1.5 flex flex-col gap-1 transition-colors ${
                            isDrop
                              ? 'bg-[var(--accent-soft)]/60 ring-2 ring-inset ring-[var(--accent-primary)]'
                              : inMonth
                                ? 'bg-[var(--bg-surface)]'
                                : 'bg-[var(--bg-subtle)]/35 opacity-60'
                          }`}
                        >
                          <div className="flex items-center justify-between px-1">
                            <button
                              type="button"
                              onClick={() => {
                                setAnchorDate(dayObj);
                                setView('day');
                              }}
                              className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[12px] font-medium tabular-nums ${
                                isToday
                                  ? 'bg-[var(--accent-primary)] text-white font-semibold'
                                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                              }`}
                            >
                              {format(dayObj, 'd')}
                            </button>
                            {dayEvents.length > 0 && (
                              <span className="text-[10.5px] text-[var(--text-muted)] tabular-nums">
                                {dayEvents.length}
                              </span>
                            )}
                          </div>

                          <div className="space-y-1">
                            {dayEvents.slice(0, 3).map((ev) => {
                              const meta = CALENDAR_EVENT_META[ev.type];
                              const client = clientMap.get(ev.clientId);
                              return (
                                <button
                                  key={ev.id}
                                  type="button"
                                  draggable={ev.draggable}
                                  onDragStart={(e) => handleDragStart(e, ev)}
                                  onClick={() => navigate(`/videos/${ev.videoId}`)}
                                  title={`${ev.video.title} (${client?.channelName ?? ''}) — ${meta.label}`}
                                  className="w-full text-left rounded-[5px] px-1.5 py-1 text-[11px] leading-tight border border-[var(--border-default)] hover:border-[var(--border-strong)] transition-colors flex items-center gap-1"
                                  style={{
                                    backgroundColor:
                                      meta.tone === 'success'
                                        ? 'var(--status-success-bg)'
                                        : meta.tone === 'warning'
                                          ? 'var(--status-warning-bg)'
                                          : meta.tone === 'danger'
                                            ? 'var(--status-danger-bg)'
                                            : meta.tone === 'info'
                                              ? 'var(--status-info-bg)'
                                              : 'var(--status-neutral-bg)',
                                    color:
                                      meta.tone === 'success'
                                        ? 'var(--status-success-text)'
                                        : meta.tone === 'warning'
                                          ? 'var(--status-warning-text)'
                                          : meta.tone === 'danger'
                                            ? 'var(--status-danger-text)'
                                            : meta.tone === 'info'
                                              ? 'var(--status-info-text)'
                                              : 'var(--status-neutral-text)',
                                  }}
                                >
                                  {ev.draggable && (
                                    <GripVertical className="h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />
                                  )}
                                  <span className="truncate font-medium">
                                    {ev.time ? `${ev.time} ` : ''}
                                    {ev.video.title}
                                  </span>
                                </button>
                              );
                            })}
                            {dayEvents.length > 3 && (
                              <button
                                type="button"
                                onClick={() => setDayModalDate(dateIso)}
                                className="w-full text-left px-1.5 py-0.5 text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
                              >
                                +{dayEvents.length - 3} more
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {view === 'week' && (
            <div className="grid grid-cols-1 md:grid-cols-7 gap-2.5">
              {weekDays.map((dayObj) => {
                const dateIso = format(dayObj, 'yyyy-MM-dd');
                const isToday = dateIso === today;
                const dayEvents = eventsByDate.get(dateIso) ?? [];
                const isDrop = dragOverDate === dateIso;
                return (
                  <section
                    key={dateIso}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragOverDate !== dateIso) setDragOverDate(dateIso);
                    }}
                    onDragLeave={() => {
                      if (dragOverDate === dateIso) setDragOverDate(null);
                    }}
                    onDrop={(e) => void handleDateDrop(e, dateIso)}
                    className={`card-surface p-2.5 min-h-[240px] flex flex-col gap-2 ${
                      isDrop ? 'ring-2 ring-[var(--accent-primary)] bg-[var(--accent-soft)]/50' : ''
                    }`}
                  >
                    <header className="flex items-center justify-between border-b border-[var(--border-default)] pb-1.5">
                      <span className="text-[11.5px] font-semibold uppercase text-[var(--text-muted)]">
                        {format(dayObj, 'EEE')}
                      </span>
                      <span
                        className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[12px] font-semibold tabular-nums ${
                          isToday ? 'bg-[var(--accent-primary)] text-white' : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {format(dayObj, 'd')}
                      </span>
                    </header>

                    {dayEvents.length === 0 ? (
                      <p className="flex-1 flex items-center justify-center text-[11.5px] text-[var(--text-muted)] py-4">
                        No events
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {dayEvents.map((ev) => {
                          const meta = CALENDAR_EVENT_META[ev.type];
                          const client = clientMap.get(ev.clientId);
                          return (
                            <div
                              key={ev.id}
                              draggable={ev.draggable}
                              onDragStart={(e) => handleDragStart(e, ev)}
                              onClick={() => navigate(`/videos/${ev.videoId}`)}
                              className="rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/40 p-2 text-[12px] cursor-pointer hover:border-[var(--border-strong)] space-y-1"
                            >
                              <Badge tone={meta.tone} dot={false}>
                                {ev.time ? `${ev.time} · ` : ''}
                                {meta.shortLabel}
                              </Badge>
                              <p className="font-medium text-[var(--text-primary)] leading-snug line-clamp-2">
                                {ev.video.title}
                              </p>
                              <p className="text-[11px] text-[var(--text-muted)] truncate">
                                {client?.channelName ?? 'Client'}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}

          {view === 'day' && (
            <div className="card-surface p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                  Events on {formatDateIN(anchorIso)}
                </h3>
                <Button variant="secondary" size="sm" onClick={() => openScheduleModal(undefined, anchorIso)}>
                  <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Schedule on this day
                </Button>
              </div>
              {(eventsByDate.get(anchorIso) ?? []).length === 0 ? (
                <EmptyState
                  icon={VectorScheduleCal as unknown as LucideIcon}
                  title="Nothing scheduled for this day"
                  description="Schedule an approved video or jump to another date."
                />
              ) : (
                <ul className="space-y-3">
                  {(eventsByDate.get(anchorIso) ?? []).map((ev) => {
                    const meta = CALENDAR_EVENT_META[ev.type];
                    const client = clientMap.get(ev.clientId);
                    return (
                      <li
                        key={ev.id}
                        className="rounded-[9px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge tone={meta.tone}>{meta.label}</Badge>
                            {ev.time && (
                              <span className="text-[12px] font-medium tabular-nums text-[var(--text-secondary)]">
                                {ev.time} ({ev.video.timezone || 'Asia/Kolkata'})
                              </span>
                            )}
                          </div>
                          <Link
                            to={`/videos/${ev.videoId}`}
                            className="block font-semibold text-[14.5px] text-[var(--text-primary)] hover:text-[var(--accent-primary)] hover:underline"
                          >
                            {ev.video.title}
                          </Link>
                          <p className="text-[12.5px] text-[var(--text-muted)]">
                            {client?.channelName ?? 'Unknown'} · Editor: {ev.video.assignedEditor}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {ev.type === 'scheduled_upload' && (
                            <>
                              <Button variant="secondary" size="sm" onClick={() => openScheduleModal(ev.videoId, anchorIso)}>
                                Reschedule
                              </Button>
                              <Button variant="primary" size="sm" onClick={() => void handlePublish(ev.video)}>
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Mark Published
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => setCancelTarget(ev.video)}>
                                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                Cancel
                              </Button>
                            </>
                          )}
                          {ev.type === 'approved_ready' && (
                            <Button variant="primary" size="sm" onClick={() => openScheduleModal(ev.videoId, anchorIso)}>
                              Schedule Upload
                            </Button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {view === 'agenda' && (
            events.length === 0 ? (
              <EmptyState
                icon={VectorScheduleCal as unknown as LucideIcon}
                title="No calendar events match"
                description="Clear your filters or schedule an approved video."
              />
            ) : (
              <div className="card-surface divide-y divide-[var(--border-default)]">
                {events.map((ev) => {
                  const meta = CALENDAR_EVENT_META[ev.type];
                  const client = clientMap.get(ev.clientId);
                  return (
                    <div
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-[var(--bg-hover)]"
                    >
                      <div className="min-w-0">
                        <Link
                          to={`/videos/${ev.videoId}`}
                          className="font-medium text-[13.5px] text-[var(--text-primary)] hover:text-[var(--accent-primary)] hover:underline"
                        >
                          {ev.video.title}
                        </Link>
                        <p className="text-[12px] text-[var(--text-muted)]">
                          {client?.channelName ?? 'Client'} · Editor: {ev.video.assignedEditor}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <Badge tone={meta.tone}>{meta.shortLabel}</Badge>
                        <span className="text-[12.5px] font-medium tabular-nums text-[var(--text-primary)]">
                          {formatDateIN(ev.date)}
                          {ev.time ? ` · ${ev.time}` : ''}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}

          <p className="text-[11.5px] text-[var(--text-muted)]">
            Drag scheduled cards in Month or Week view to reschedule. Manual YouTube publishing only.
          </p>
        </div>

        {/* Upcoming Schedules Panel */}
        <aside className="xl:col-span-3 space-y-4">
          <div className="card-surface p-4 space-y-4">
            <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <VectorScheduleCal className="h-4 w-4 text-[var(--accent-primary)]" />
              Upcoming Schedules
            </h3>

            <UpcomingGroup
              title="Today's Uploads"
              icon={Clock}
              videos={upcoming.todayUploads}
              clientMap={clientMap}
              emptyText="No uploads today"
            />
            <UpcomingGroup
              title="Tomorrow's Uploads"
              icon={CalendarDays}
              videos={upcoming.tomorrowUploads}
              clientMap={clientMap}
              emptyText="No uploads tomorrow"
            />
            <UpcomingGroup
              title="Next 7 Days"
              icon={CalendarDays}
              videos={upcoming.nextSevenDays}
              clientMap={clientMap}
              emptyText="No upcoming uploads"
            />
            <UpcomingGroup
              title="Overdue Deadlines"
              icon={AlertTriangle}
              videos={upcoming.overdueDeadlines}
              clientMap={clientMap}
              emptyText="No overdue deadlines"
              tone="danger"
            />
            <UpcomingGroup
              title="Awaiting Approval"
              icon={Clock}
              videos={upcoming.awaitingApproval}
              clientMap={clientMap}
              emptyText="No pending approvals"
              tone="warning"
            />
          </div>
        </aside>
      </div>

      {/* Modals */}
      <ScheduleVideoModal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        defaultVideoId={scheduleVideoId}
        defaultDate={scheduleDefaultDate}
        minSpacingHours={minSpacingHours}
      />

      {/* Conflict confirmation modal for drag-and-drop */}
      <Modal
        open={Boolean(pendingDrop)}
        onClose={() => setPendingDrop(null)}
        title="Confirm Reschedule With Warning"
        description={
          pendingDrop
            ? `Moving "${pendingDrop.video.title}" to ${formatDateIN(pendingDrop.targetDate)} triggered scheduling warnings.`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setPendingDrop(null)} disabled={dropBusy}>
              Keep Current Date
            </Button>
            <Button variant="primary" onClick={() => void confirmPendingDrop()} loading={dropBusy}>
              Confirm Reschedule
            </Button>
          </>
        }
      >
        {pendingDrop && (
          <div className="space-y-4">
            <ul className="list-disc pl-5 space-y-1.5 text-[13px] text-[var(--status-warning-text)] rounded-[8px] border border-[#d97706]/35 bg-[var(--status-warning-bg)] p-3.5">
              {pendingDrop.conflicts.map((c, idx) => (
                <li key={idx}>{c.message}</li>
              ))}
            </ul>
            <FieldWrapper id="drop-reason" label="Reason / Resolution Note">
              <TextInput
                id="drop-reason"
                value={dropReason}
                onChange={(e) => setDropReason(e.target.value)}
                placeholder="e.g. Client requested back-to-back launch week."
              />
            </FieldWrapper>
          </div>
        )}
      </Modal>

      {/* Day overflow modal */}
      <Modal
        open={Boolean(dayModalDate)}
        onClose={() => setDayModalDate(null)}
        title={dayModalDate ? `All Events — ${formatDateIN(dayModalDate)}` : 'Day Events'}
      >
        <ul className="divide-y divide-[var(--border-default)]">
          {dayModalEvents.map((ev) => (
            <li key={ev.id} className="py-2.5 flex items-center justify-between gap-2">
              <Link
                to={`/videos/${ev.videoId}`}
                className="text-[13px] font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] hover:underline"
              >
                {ev.video.title}
              </Link>
              <Badge tone={CALENDAR_EVENT_META[ev.type].tone}>{CALENDAR_EVENT_META[ev.type].shortLabel}</Badge>
            </li>
          ))}
        </ul>
      </Modal>

      {/* Cancel schedule confirm dialog */}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={() => void confirmCancelSchedule()}
        loading={cancelBusy}
        variant="danger"
        title={cancelTarget ? `Cancel schedule for "${cancelTarget.title}"?` : 'Cancel schedule?'}
        description="The video will NOT be deleted — it will return to Approved status and retain its schedule history."
        confirmLabel="Cancel Schedule"
      />
    </div>
  );
}

function UpcomingGroup({
  title,
  icon: Icon,
  videos,
  clientMap,
  emptyText,
  tone = 'default',
}: {
  title: string;
  icon: typeof Clock;
  videos: Video[];
  clientMap: Map<string, { channelName: string }>;
  emptyText: string;
  tone?: 'default' | 'danger' | 'warning';
}) {
  const headClass =
    tone === 'danger'
      ? 'text-[var(--status-danger-text)]'
      : tone === 'warning'
        ? 'text-[var(--status-warning-text)]'
        : 'text-[var(--text-secondary)]';

  return (
    <div className="space-y-1.5 border-t border-[var(--border-default)] pt-3 first:border-t-0 first:pt-0">
      <div className="flex items-center justify-between">
        <p className={`inline-flex items-center gap-1.5 text-[12px] font-semibold ${headClass}`}>
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          {title}
        </p>
        <span className="text-[11px] font-semibold tabular-nums text-[var(--text-muted)]">
          {videos.length}
        </span>
      </div>
      {videos.length === 0 ? (
        <p className="text-[11.5px] text-[var(--text-muted)]">{emptyText}</p>
      ) : (
        <ul className="space-y-1.5">
          {videos.slice(0, 4).map((v) => (
            <li key={v.id}>
              <Link
                to={`/videos/${v.id}`}
                className="block rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-subtle)]/35 px-2.5 py-2 hover:border-[var(--border-strong)] transition-colors"
              >
                <p className="text-[12.5px] font-medium text-[var(--text-primary)] truncate">{v.title}</p>
                <p className="text-[11px] text-[var(--text-muted)] truncate tabular-nums">
                  {clientMap.get(v.clientId)?.channelName ?? 'Client'} ·{' '}
                  {formatShortDateIN(v.status === 'scheduled' ? v.scheduledPublishDate : v.deadline)}
                  {v.status === 'scheduled' && v.scheduledTime ? ` ${v.scheduledTime}` : ''}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
