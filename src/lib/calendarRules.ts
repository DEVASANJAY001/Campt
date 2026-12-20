import {
  addDays,
  differenceInHours,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import type { Video, VideoStatus } from '../types/domain';
import { isDateOverdue, todayISO } from './dates';

export type CalendarEventType =
  | 'editing_deadline'
  | 'completion_expected'
  | 'client_review'
  | 'revision_deadline'
  | 'approved_ready'
  | 'scheduled_upload'
  | 'published_video';

export interface CalendarEvent {
  id: string;
  videoId: string;
  video: Video;
  clientId: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  type: CalendarEventType;
  label: string;
  draggable: boolean;
}

export const CALENDAR_EVENT_META: Record<
  CalendarEventType,
  { label: string; shortLabel: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  editing_deadline: { label: 'Editing Deadline', shortLabel: 'Deadline', tone: 'neutral' },
  completion_expected: { label: 'Expected Completion', shortLabel: 'Completion', tone: 'info' },
  client_review: { label: 'Client Review', shortLabel: 'Review', tone: 'warning' },
  revision_deadline: { label: 'Revision Deadline', shortLabel: 'Revision', tone: 'danger' },
  approved_ready: { label: 'Approved (Ready)', shortLabel: 'Approved', tone: 'success' },
  scheduled_upload: { label: 'Scheduled Upload', shortLabel: 'Upload', tone: 'info' },
  published_video: { label: 'Published', shortLabel: 'Published', tone: 'success' },
};

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

export const TIMEZONE_OPTIONS = [
  'Asia/Kolkata',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Asia/Dubai',
  'Asia/Singapore',
];

/**
 * Derives calendar events directly from existing Video records
 * (single source of truth — zero duplicate video/event storage).
 */
export function buildCalendarEvents(videos: Video[]): CalendarEvent[] {
  const events: CalendarEvent[] = [];

  for (const video of videos) {
    if (video.archivedAt) continue;

    // 1. Editing / workflow deadline events for non-published videos
    if (video.status !== 'published' && video.deadline) {
      let type: CalendarEventType = 'editing_deadline';
      if (video.status === 'editing_completed') type = 'completion_expected';
      else if (video.status === 'awaiting_approval') type = 'client_review';
      else if (video.status === 'revision_requested') type = 'revision_deadline';
      else if (video.status === 'approved') type = 'approved_ready';

      if (video.status !== 'scheduled') {
        events.push({
          id: `${video.id}:deadline`,
          videoId: video.id,
          video,
          clientId: video.clientId,
          date: video.deadline,
          type,
          label: CALENDAR_EVENT_META[type].shortLabel,
          draggable: false,
        });
      }
    }

    // 2. Scheduled YouTube upload event (draggable!)
    if (video.status === 'scheduled' && video.scheduledPublishDate) {
      events.push({
        id: `${video.id}:upload`,
        videoId: video.id,
        video,
        clientId: video.clientId,
        date: video.scheduledPublishDate,
        time: video.scheduledTime || '18:00',
        type: 'scheduled_upload',
        label: CALENDAR_EVENT_META.scheduled_upload.shortLabel,
        draggable: true,
      });
    }

    // 3. Published video record
    if (video.status === 'published' && (video.publishedDate || video.scheduledPublishDate)) {
      events.push({
        id: `${video.id}:published`,
        videoId: video.id,
        video,
        clientId: video.clientId,
        date: video.publishedDate || video.scheduledPublishDate!,
        time: video.scheduledTime,
        type: 'published_video',
        label: CALENDAR_EVENT_META.published_video.shortLabel,
        draggable: false,
      });
    }
  }

  return events.sort((a, b) => {
    const dc = a.date.localeCompare(b.date);
    if (dc !== 0) return dc;
    return (a.time || '23:59').localeCompare(b.time || '23:59');
  });
}

export interface ScheduleConflict {
  code:
    | 'same_time'
    | 'spacing_too_close'
    | 'unapproved_video'
    | 'missing_final_link'
    | 'missing_metadata';
  severity: 'error' | 'warning';
  message: string;
  conflictingVideoId?: string;
}

function toLocalDateTime(date: string, time = '18:00'): Date {
  const [h, m] = time.split(':').map((n) => Number(n) || 0);
  const dt = parseISO(date);
  dt.setHours(h, m, 0, 0);
  return dt;
}

/**
 * Checks a candidate schedule slot against existing scheduled videos and completeness rules.
 */
export function detectScheduleConflicts(params: {
  video: Video;
  targetDate: string;
  targetTime: string;
  allVideos: Video[];
  minSpacingHours?: number;
  youtubeTitle?: string;
  thumbnailUrl?: string;
}): ScheduleConflict[] {
  const conflicts: ScheduleConflict[] = [];
  const minSpacing = Math.max(0, params.minSpacingHours ?? 24);
  const candidateDt = toLocalDateTime(params.targetDate, params.targetTime);

  // Rule: unapproved video warning
  if (params.video.status !== 'approved' && params.video.status !== 'scheduled') {
    conflicts.push({
      code: 'unapproved_video',
      severity: 'error',
      message: `Video is currently "${params.video.status.replace(/_/g, ' ')}" and has not been approved yet.`,
    });
  }

  // Rule: missing final video link
  if (!params.video.finalVideoUrl?.trim()) {
    conflicts.push({
      code: 'missing_final_link',
      severity: 'warning',
      message: 'Final edited video URL is missing.',
    });
  }

  // Rule: missing publishing metadata
  const titleVal = params.youtubeTitle !== undefined ? params.youtubeTitle : params.video.youtubeTitle;
  const thumbVal = params.thumbnailUrl !== undefined ? params.thumbnailUrl : params.video.thumbnailUrl;
  if (!titleVal?.trim() || !thumbVal?.trim()) {
    const missing: string[] = [];
    if (!titleVal?.trim()) missing.push('YouTube title');
    if (!thumbVal?.trim()) missing.push('thumbnail link');
    conflicts.push({
      code: 'missing_metadata',
      severity: 'warning',
      message: `Missing required publishing info: ${missing.join(' & ')}.`,
    });
  }

  // Rule: compare against other scheduled videos for the same client
  for (const other of params.allVideos) {
    if (other.id === params.video.id || other.archivedAt) continue;
    if (other.clientId !== params.video.clientId) continue;
    if (other.status !== 'scheduled' || !other.scheduledPublishDate) continue;

    const otherTime = other.scheduledTime || '18:00';
    const otherDt = toLocalDateTime(other.scheduledPublishDate, otherTime);
    const diffHrs = Math.abs(differenceInHours(candidateDt, otherDt));

    if (other.scheduledPublishDate === params.targetDate && otherTime === params.targetTime) {
      conflicts.push({
        code: 'same_time',
        severity: 'error',
        conflictingVideoId: other.id,
        message: `Same-time conflict with "${other.title}" (${other.scheduledPublishDate} at ${otherTime}).`,
      });
    } else if (minSpacing > 0 && diffHrs < minSpacing) {
      conflicts.push({
        code: 'spacing_too_close',
        severity: 'warning',
        conflictingVideoId: other.id,
        message: `Scheduled only ${diffHrs}h away from "${other.title}" (minimum spacing: ${minSpacing}h).`,
      });
    }
  }

  return conflicts;
}

export function getMonthGridDays(anchorDate: Date): Date[] {
  const start = startOfWeek(startOfMonth(anchorDate), { weekStartsOn: 1 }); // Monday start
  const end = endOfWeek(endOfMonth(anchorDate), { weekStartsOn: 1 });
  const days: Date[] = [];
  let cursor = start;
  while (cursor <= end) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return days;
}

export function getWeekDays(anchorDate: Date): Date[] {
  const start = startOfWeek(anchorDate, { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function filterCalendarEvents(
  events: CalendarEvent[],
  options: {
    selectedClientIds: string[];
    statusFilter: 'all' | VideoStatus;
    eventTypeFilter: 'all' | CalendarEventType;
  },
): CalendarEvent[] {
  return events.filter((ev) => {
    if (options.selectedClientIds.length > 0 && !options.selectedClientIds.includes(ev.clientId)) {
      return false;
    }
    if (options.statusFilter !== 'all' && ev.video.status !== options.statusFilter) {
      return false;
    }
    if (options.eventTypeFilter !== 'all' && ev.type !== options.eventTypeFilter) {
      return false;
    }
    return true;
  });
}

export interface UpcomingSchedulesBucket {
  todayUploads: Video[];
  tomorrowUploads: Video[];
  nextSevenDays: Video[];
  overdueDeadlines: Video[];
  awaitingApproval: Video[];
}

export function buildUpcomingSchedules(videos: Video[]): UpcomingSchedulesBucket {
  const today = todayISO();
  const tomorrow = format(addDays(startOfDay(new Date()), 1), 'yyyy-MM-dd');
  const next7 = format(addDays(startOfDay(new Date()), 7), 'yyyy-MM-dd');
  const active = videos.filter((v) => !v.archivedAt);

  const scheduled = active
    .filter((v) => v.status === 'scheduled' && v.scheduledPublishDate)
    .sort((a, b) => (a.scheduledPublishDate || '').localeCompare(b.scheduledPublishDate || ''));

  return {
    todayUploads: scheduled.filter((v) => v.scheduledPublishDate === today),
    tomorrowUploads: scheduled.filter((v) => v.scheduledPublishDate === tomorrow),
    nextSevenDays: scheduled.filter(
      (v) => v.scheduledPublishDate! > tomorrow && v.scheduledPublishDate! <= next7,
    ),
    overdueDeadlines: active
      .filter((v) => v.status !== 'published' && v.status !== 'scheduled' && isDateOverdue(v.deadline))
      .sort((a, b) => a.deadline.localeCompare(b.deadline)),
    awaitingApproval: active
      .filter((v) => v.status === 'awaiting_approval')
      .sort((a, b) => a.deadline.localeCompare(b.deadline)),
  };
}
