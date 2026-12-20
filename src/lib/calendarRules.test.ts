import { describe, expect, it } from 'vitest';
import { addDays, format } from 'date-fns';
import {
  buildCalendarEvents,
  buildUpcomingSchedules,
  detectScheduleConflicts,
  filterCalendarEvents,
  getMonthGridDays,
  getWeekDays,
} from './calendarRules';
import { createDemoSeedState } from '../data/seedData';

describe('calendarRules', () => {
  it('derives calendar events directly from existing videos without duplicating records', () => {
    const state = createDemoSeedState();
    const events = buildCalendarEvents(state.videos);
    expect(events.length).toBeGreaterThan(0);

    const uploadEvents = events.filter((e) => e.type === 'scheduled_upload');
    expect(uploadEvents.every((e) => e.draggable)).toBe(true);
    expect(uploadEvents.every((e) => e.video.status === 'scheduled')).toBe(true);

    const publishedEvents = events.filter((e) => e.type === 'published_video');
    expect(publishedEvents.every((e) => !e.draggable)).toBe(true);
  });

  it('detects same-time conflicts, spacing violations, unapproved videos, and missing metadata', () => {
    const state = createDemoSeedState();
    const scheduled = state.videos.find((v) => v.status === 'scheduled')!;
    const approvedSameClient = {
      ...state.videos.find((v) => v.status === 'approved')!,
      clientId: scheduled.clientId,
      finalVideoUrl: undefined,
      youtubeTitle: '',
      thumbnailUrl: '',
    };

    const sameTimeConflicts = detectScheduleConflicts({
      video: approvedSameClient,
      targetDate: scheduled.scheduledPublishDate!,
      targetTime: scheduled.scheduledTime || '18:00',
      allVideos: state.videos,
      minSpacingHours: 24,
    });
    expect(sameTimeConflicts.some((c) => c.code === 'same_time')).toBe(true);
    expect(sameTimeConflicts.some((c) => c.code === 'missing_final_link')).toBe(true);
    expect(sameTimeConflicts.some((c) => c.code === 'missing_metadata')).toBe(true);

    const closeConflicts = detectScheduleConflicts({
      video: approvedSameClient,
      targetDate: scheduled.scheduledPublishDate!,
      targetTime: '20:00',
      allVideos: state.videos,
      minSpacingHours: 24,
    });
    expect(closeConflicts.some((c) => c.code === 'spacing_too_close')).toBe(true);

    const unapproved = state.videos.find((v) => v.status === 'editing')!;
    const unapprovedConflicts = detectScheduleConflicts({
      video: unapproved,
      targetDate: format(addDays(new Date(), 5), 'yyyy-MM-dd'),
      targetTime: '18:00',
      allVideos: state.videos,
    });
    expect(unapprovedConflicts.some((c) => c.code === 'unapproved_video')).toBe(true);
  });

  it('builds month/week grids, filters clients, and categorizes upcoming schedules', () => {
    const grid = getMonthGridDays(new Date(2026, 11, 20));
    expect(grid.length % 7).toBe(0);
    expect(grid.length).toBeGreaterThanOrEqual(28);
    expect(getWeekDays(new Date(2026, 11, 20)).length).toBe(7);

    const state = createDemoSeedState();
    const events = buildCalendarEvents(state.videos);
    const filtered = filterCalendarEvents(events, {
      selectedClientIds: ['cli-2'],
      statusFilter: 'all',
      eventTypeFilter: 'all',
    });
    expect(filtered.every((e) => e.clientId === 'cli-2')).toBe(true);

    const upcoming = buildUpcomingSchedules(state.videos);
    expect(upcoming.awaitingApproval.every((v) => v.status === 'awaiting_approval')).toBe(true);
    expect(upcoming.overdueDeadlines.every((v) => v.status !== 'published')).toBe(true);
    // Today, Tomorrow, and Next 7 Days must never duplicate the same video
    const todayIds = new Set(upcoming.todayUploads.map((v) => v.id));
    const tomorrowIds = new Set(upcoming.tomorrowUploads.map((v) => v.id));
    expect(upcoming.nextSevenDays.every((v) => !todayIds.has(v.id) && !tomorrowIds.has(v.id))).toBe(true);
  });

  it('does not flag same-time conflicts across different clients', () => {
    const state = createDemoSeedState();
    const scheduled = state.videos.find((v) => v.status === 'scheduled')!;
    const approvedOtherClient = {
      ...state.videos.find((v) => v.status === 'approved')!,
      clientId: 'cli-other',
      finalVideoUrl: 'https://drive.google.com/final.mp4',
      youtubeTitle: 'Final Title',
      thumbnailUrl: 'https://drive.google.com/thumb.png',
    };

    const conflicts = detectScheduleConflicts({
      video: approvedOtherClient,
      targetDate: scheduled.scheduledPublishDate!,
      targetTime: scheduled.scheduledTime || '18:00',
      allVideos: state.videos,
      minSpacingHours: 24,
    });
    expect(conflicts).toEqual([]);
  });

  it('applies combined multi-client, status, and event type filters cleanly', () => {
    const state = createDemoSeedState();
    const events = buildCalendarEvents(state.videos);
    const filtered = filterCalendarEvents(events, {
      selectedClientIds: ['cli-1', 'cli-4'],
      statusFilter: 'scheduled',
      eventTypeFilter: 'scheduled_upload',
    });
    expect(filtered.length).toBeGreaterThan(0);
    expect(
      filtered.every(
        (e) =>
          (e.clientId === 'cli-1' || e.clientId === 'cli-4') &&
          e.video.status === 'scheduled' &&
          e.type === 'scheduled_upload',
      ),
    ).toBe(true);
  });

  it('retains schedule history on published videos and orders daily events chronologically', () => {
    const state = createDemoSeedState();
    const pubDate = format(addDays(new Date(), 2), 'yyyy-MM-dd');
    const publishedWithHistory = {
      ...state.videos[0],
      status: 'published' as const,
      publishedDate: pubDate,
      scheduledPublishDate: pubDate,
      scheduledTime: '19:30',
      scheduleHistory: [
        {
          id: 'sh-1',
          action: 'published' as const,
          newDate: pubDate,
          performedBy: 'Admin',
          timestamp: new Date().toISOString(),
        },
      ],
    };
    const earlierUpload = {
      ...state.videos[4],
      status: 'scheduled' as const,
      scheduledPublishDate: pubDate,
      scheduledTime: '09:00',
    };
    const events = buildCalendarEvents([publishedWithHistory, earlierUpload]).filter(
      (e) => e.date === pubDate,
    );
    expect(events.map((e) => e.time)).toEqual(['09:00', '19:30']);
    expect(publishedWithHistory.scheduleHistory).toHaveLength(1);
  });
});
