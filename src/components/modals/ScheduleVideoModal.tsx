import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { addDays, format } from 'date-fns';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { FieldWrapper, SelectInput, TextArea, TextInput } from '../ui/FormField';
import { DatePicker } from '../ui/DatePicker';
import { useDataStore } from '../../store/dataStore';
import { useToast } from '../ui/Toast';
import { isValidUrlOptional } from '../../lib/clientRules';
import {
  DEFAULT_TIMEZONE,
  detectScheduleConflicts,
  TIMEZONE_OPTIONS,
} from '../../lib/calendarRules';

interface Props {
  open: boolean;
  onClose: () => void;
  defaultVideoId?: string;
  defaultDate?: string;
  minSpacingHours?: number;
}

export function ScheduleVideoModal({
  open,
  onClose,
  defaultVideoId,
  defaultDate,
  minSpacingHours = 24,
}: Props) {
  const { state, scheduleVideo } = useDataStore();
  const { pushToast } = useToast();

  // Only Approved videos can be newly scheduled; Scheduled videos can be rescheduled
  const schedulableVideos = useMemo(
    () =>
      state.videos.filter(
        (v) => !v.archivedAt && (v.status === 'approved' || v.status === 'scheduled'),
      ),
    [state.videos],
  );

  const [clientFilterId, setClientFilterId] = useState('all');
  const [videoId, setVideoId] = useState('');
  const [publishDate, setPublishDate] = useState(
    defaultDate || format(addDays(new Date(), 1), 'yyyy-MM-dd'),
  );
  const [publishTime, setPublishTime] = useState('18:00');
  const [timezone, setTimezone] = useState(DEFAULT_TIMEZONE);
  const [youtubeTitle, setYoutubeTitle] = useState('');
  const [youtubeDescription, setYoutubeDescription] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [publishingNotes, setPublishingNotes] = useState('');
  const [acknowledgeConflicts, setAcknowledgeConflicts] = useState(false);
  const [conflictReason, setConflictReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const filteredOptions = useMemo(
    () =>
      schedulableVideos.filter(
        (v) => clientFilterId === 'all' || v.clientId === clientFilterId,
      ),
    [schedulableVideos, clientFilterId],
  );

  const selectedVideo = state.videos.find((v) => v.id === videoId);

  const hydrateFromVideo = (vidId: string) => {
    setVideoId(vidId);
    const v = state.videos.find((item) => item.id === vidId);
    if (!v) return;
    setClientFilterId(v.clientId);
    setPublishDate(
      defaultDate || v.scheduledPublishDate || format(addDays(new Date(), 1), 'yyyy-MM-dd'),
    );
    setPublishTime(v.scheduledTime || '18:00');
    setTimezone(v.timezone || DEFAULT_TIMEZONE);
    setYoutubeTitle(v.youtubeTitle || v.title);
    setYoutubeDescription(v.youtubeDescription || v.description || '');
    setThumbnailUrl(v.thumbnailUrl || '');
    setPublishingNotes(v.publishingNotes || '');
    setAcknowledgeConflicts(false);
    setConflictReason('');
    setError(null);
  };

  useEffect(() => {
    if (!open) return;
    const initialId =
      defaultVideoId && schedulableVideos.some((v) => v.id === defaultVideoId)
        ? defaultVideoId
        : schedulableVideos[0]?.id || '';
    setClientFilterId('all');
    if (initialId) {
      hydrateFromVideo(initialId);
    } else {
      setVideoId('');
      setPublishDate(defaultDate || format(addDays(new Date(), 1), 'yyyy-MM-dd'));
      setPublishTime('18:00');
      setTimezone(DEFAULT_TIMEZONE);
      setYoutubeTitle('');
      setYoutubeDescription('');
      setThumbnailUrl('');
      setPublishingNotes('');
      setAcknowledgeConflicts(false);
      setConflictReason('');
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultVideoId, defaultDate]);

  const conflicts = useMemo(() => {
    if (!selectedVideo || !publishDate) return [];
    return detectScheduleConflicts({
      video: selectedVideo,
      targetDate: publishDate,
      targetTime: publishTime || '18:00',
      allVideos: state.videos,
      minSpacingHours,
      youtubeTitle,
      thumbnailUrl,
    });
  }, [selectedVideo, publishDate, publishTime, state.videos, minSpacingHours, youtubeTitle, thumbnailUrl]);

  const hasConflicts = conflicts.length > 0;
  const hasBlockingError = conflicts.some((c) => c.code === 'unapproved_video');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedVideo) {
      setError('Select an Approved video to schedule.');
      return;
    }
    if (!publishDate) {
      setError('Choose a publishing date.');
      return;
    }
    if (!isValidUrlOptional(thumbnailUrl)) {
      setError('Thumbnail link must be a valid http(s) URL.');
      return;
    }
    if (hasBlockingError) {
      setError('Only Approved videos can be scheduled. Approve this video first.');
      return;
    }
    if (hasConflicts && !acknowledgeConflicts) {
      setError('Please review and acknowledge the scheduling warning(s) above before confirming.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await scheduleVideo({
        videoId: selectedVideo.id,
        scheduledPublishDate: publishDate,
        scheduledTime: publishTime || '18:00',
        timezone,
        youtubeTitle,
        youtubeDescription,
        thumbnailUrl,
        publishingNotes,
        conflictResolutionReason: hasConflicts
          ? conflictReason.trim() || 'Acknowledged warnings and confirmed schedule.'
          : undefined,
      });
      pushToast(`Scheduled "${selectedVideo.title}" for ${publishDate} at ${publishTime} (${timezone}).`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save schedule.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={selectedVideo?.status === 'scheduled' ? 'Reschedule / Edit Upload' : 'Schedule Video Upload'}
      description="Only Approved videos can be scheduled. Updates the existing video record without duplicating it."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            form="schedule-video-form"
            loading={saving}
            disabled={schedulableVideos.length === 0 || hasBlockingError}
          >
            {selectedVideo?.status === 'scheduled' ? 'Update Schedule' : 'Schedule Upload'}
          </Button>
        </>
      }
    >
      <form id="schedule-video-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        {schedulableVideos.length === 0 && (
          <div className="rounded-[8px] border border-[#d97706]/35 bg-[var(--status-warning-bg)] px-3.5 py-3 text-[13px] text-[var(--status-warning-text)]">
            No Approved videos are available to schedule yet. Move a video to <strong>Approved</strong> in Video Management first.
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-[8px] border border-[#dc2626]/35 bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-[12.5px] text-[var(--status-danger-text)]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FieldWrapper id="sch-client" label="Client Filter">
            <SelectInput
              id="sch-client"
              value={clientFilterId}
              onChange={(e) => {
                const next = e.target.value;
                setClientFilterId(next);
                const first = schedulableVideos.find((v) => next === 'all' || v.clientId === next);
                if (first) hydrateFromVideo(first.id);
              }}
            >
              <option value="all">All Clients</option>
              {state.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.channelName}
                </option>
              ))}
            </SelectInput>
          </FieldWrapper>

          <FieldWrapper id="sch-video" label="Approved Video" required>
            <SelectInput
              id="sch-video"
              value={videoId}
              onChange={(e) => hydrateFromVideo(e.target.value)}
            >
              {filteredOptions.length === 0 && <option value="">No approved videos for this client</option>}
              {filteredOptions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.title} ({v.status === 'scheduled' ? 'Scheduled' : 'Approved'})
                </option>
              ))}
            </SelectInput>
          </FieldWrapper>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <FieldWrapper id="sch-date" label="Publishing Date" required>
            <DatePicker
              id="sch-date"
              required
              value={publishDate}
              onChange={setPublishDate}
            />
          </FieldWrapper>
          <FieldWrapper id="sch-time" label="Publishing Time" required>
            <TextInput
              id="sch-time"
              type="time"
              value={publishTime}
              onChange={(e) => setPublishTime(e.target.value)}
            />
          </FieldWrapper>
          <FieldWrapper id="sch-tz" label="Time Zone">
            <SelectInput id="sch-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
              {TIMEZONE_OPTIONS.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </SelectInput>
          </FieldWrapper>
        </div>

        {/* Live Conflict / Warning Panel */}
        {conflicts.length > 0 && (
          <div className="rounded-[9px] border border-[#d97706]/40 bg-[var(--status-warning-bg)]/80 p-3.5 space-y-2.5 text-[12.5px] text-[var(--status-warning-text)]">
            <p className="font-semibold flex items-center gap-1.5">
              {conflicts.some((c) => c.severity === 'error') ? (
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              {conflicts.length} scheduling {conflicts.length === 1 ? 'warning' : 'warnings'} detected
            </p>
            <ul className="list-disc pl-5 space-y-1">
              {conflicts.map((c, idx) => (
                <li key={`${c.code}-${idx}`}>{c.message}</li>
              ))}
            </ul>
            {!hasBlockingError && (
              <div className="pt-1 space-y-2 border-t border-[#d97706]/25">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acknowledgeConflicts}
                    onChange={(e) => setAcknowledgeConflicts(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-[#d97706]"
                  />
                  <span className="font-medium">
                    Acknowledge warning(s) and confirm schedule
                  </span>
                </label>
                {acknowledgeConflicts && (
                  <TextInput
                    aria-label="Conflict resolution reason"
                    value={conflictReason}
                    onChange={(e) => setConflictReason(e.target.value)}
                    placeholder="Optional note (e.g. Thumbnail arriving 2h before upload)"
                  />
                )}
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FieldWrapper id="sch-yt-title" label="YouTube Title">
            <TextInput
              id="sch-yt-title"
              value={youtubeTitle}
              onChange={(e) => setYoutubeTitle(e.target.value)}
              placeholder="Optimized publishing title"
            />
          </FieldWrapper>
          <FieldWrapper id="sch-thumb" label="Thumbnail Link">
            <TextInput
              id="sch-thumb"
              type="url"
              value={thumbnailUrl}
              onChange={(e) => setThumbnailUrl(e.target.value)}
              placeholder="https://drive.google.com/..."
            />
          </FieldWrapper>
        </div>

        <FieldWrapper id="sch-yt-desc" label="YouTube Description">
          <TextArea
            id="sch-yt-desc"
            value={youtubeDescription}
            onChange={(e) => setYoutubeDescription(e.target.value)}
            placeholder="Video description, chapters, hashtags..."
          />
        </FieldWrapper>

        <FieldWrapper id="sch-notes" label="Upload / Publishing Notes">
          <TextInput
            id="sch-notes"
            value={publishingNotes}
            onChange={(e) => setPublishingNotes(e.target.value)}
            placeholder="Playlist, end screen, cards, pinned comment reminder..."
          />
        </FieldWrapper>
      </form>
    </Modal>
  );
}
