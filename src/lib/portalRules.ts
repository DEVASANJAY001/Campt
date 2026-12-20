import type { Invoice, Video, VideoStatus } from '../types/domain';

export const MAX_FOOTAGE_UPLOAD_BYTES = 500 * 1024 * 1024; // 500 MB
export const ALLOWED_FOOTAGE_MIME_PREFIXES = ['video/', 'image/'] as const;
export const ALLOWED_FOOTAGE_EXACT_MIMES = ['application/pdf', 'application/zip', 'application/x-zip-compressed'] as const;

export function validateFootageFile(file: { size: number; type: string; name: string }): { ok: true } | { ok: false; error: string } {
  if (file.size <= 0) {
    return { ok: false, error: 'Selected file is empty.' };
  }
  if (file.size > MAX_FOOTAGE_UPLOAD_BYTES) {
    return { ok: false, error: 'File exceeds the 500 MB upload limit. Share a Google Drive / cloud link instead.' };
  }
  const typeOk =
    ALLOWED_FOOTAGE_MIME_PREFIXES.some((p) => file.type.startsWith(p)) ||
    ALLOWED_FOOTAGE_EXACT_MIMES.includes(file.type as (typeof ALLOWED_FOOTAGE_EXACT_MIMES)[number]);
  if (!typeOk) {
    return {
      ok: false,
      error: `Unsupported file type "${file.type || file.name}". Upload a video, image, PDF, or ZIP archive.`,
    };
  }
  return { ok: true };
}

export function canClientApproveOrRevise(video: Video, clientId: string): boolean {
  return !video.archivedAt && video.clientId === clientId && video.status === 'awaiting_approval';
}

export function filterClientVisibleInvoices(invoices: Invoice[], clientId: string): Invoice[] {
  // Clients NEVER see unreviewed Draft invoices or another client's invoices
  return invoices.filter((i) => i.clientId === clientId && i.status !== 'draft');
}

export function filterClientVisibleVideos(videos: Video[], clientId: string): Video[] {
  return videos.filter((v) => !v.archivedAt && v.clientId === clientId);
}

export const CLIENT_TIMELINE_STEPS: { status: VideoStatus; label: string }[] = [
  { status: 'received', label: 'Footage Received' },
  { status: 'editing', label: 'Editing Started' },
  { status: 'editing_completed', label: 'Editing Completed' },
  { status: 'awaiting_approval', label: 'Awaiting Approval' },
  { status: 'approved', label: 'Approved' },
  { status: 'scheduled', label: 'Scheduled' },
  { status: 'published', label: 'Published' },
];

export function getTimelineStepIndex(status: VideoStatus): number {
  if (status === 'revision_requested') return 3; // Highlight at review/approval loop
  const idx = CLIENT_TIMELINE_STEPS.findIndex((s) => s.status === status);
  return idx >= 0 ? idx : 0;
}

export function sanitizeClientProfilePatch(input: {
  name: string;
  phone: string;
  youtubeChannelUrl: string;
}) {
  return {
    name: input.name.trim(),
    phone: input.phone.trim(),
    youtubeChannelUrl: input.youtubeChannelUrl.trim(),
    updatedAt: new Date().toISOString(),
  };
}
