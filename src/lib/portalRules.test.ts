import { describe, expect, it } from 'vitest';
import {
  canClientApproveOrRevise,
  filterClientVisibleInvoices,
  filterClientVisibleVideos,
  getTimelineStepIndex,
  sanitizeClientProfilePatch,
  validateFootageFile,
} from './portalRules';
import { createDemoSeedState } from '../data/seedData';

describe('portalRules (client isolation & workflow guards)', () => {
  it('isolates videos and hides draft invoices from clients', () => {
    const state = createDemoSeedState();
    const c1Videos = filterClientVisibleVideos(state.videos, 'cli-1');
    expect(c1Videos.length).toBeGreaterThan(0);
    expect(c1Videos.every((v) => v.clientId === 'cli-1')).toBe(true);

    // cli-4 has a draft invoice in seed data — MUST be hidden from client portal
    const c4All = state.invoices.filter((i) => i.clientId === 'cli-4');
    const c4Visible = filterClientVisibleInvoices(state.invoices, 'cli-4');
    expect(c4All.some((i) => i.status === 'draft')).toBe(true);
    expect(c4Visible.every((i) => i.clientId === 'cli-4' && i.status !== 'draft')).toBe(true);
  });

  it('allows client approval/revision ONLY when status is awaiting_approval for own clientId', () => {
    const state = createDemoSeedState();
    const awaiting = state.videos.find((v) => v.status === 'awaiting_approval')!;
    const editing = state.videos.find((v) => v.status === 'editing')!;

    expect(canClientApproveOrRevise(awaiting, awaiting.clientId)).toBe(true);
    expect(canClientApproveOrRevise(awaiting, 'other-client')).toBe(false);
    expect(canClientApproveOrRevise(editing, editing.clientId)).toBe(false);
  });

  it('validates footage upload MIME type and 500 MB size cap', () => {
    expect(validateFootageFile({ name: 'clip.mp4', type: 'video/mp4', size: 1024 * 1024 }).ok).toBe(true);
    expect(validateFootageFile({ name: 'script.pdf', type: 'application/pdf', size: 5000 }).ok).toBe(true);
    expect(validateFootageFile({ name: 'huge.mov', type: 'video/quicktime', size: 600 * 1024 * 1024 }).ok).toBe(false);
    expect(validateFootageFile({ name: 'bad.exe', type: 'application/x-msdownload', size: 1024 }).ok).toBe(false);
    expect(validateFootageFile({ name: 'empty.mp4', type: 'video/mp4', size: 0 }).ok).toBe(false);
  });

  it('maps timeline steps and restricts profile updates strictly to safe fields', () => {
    expect(getTimelineStepIndex('received')).toBe(0);
    expect(getTimelineStepIndex('awaiting_approval')).toBe(3);
    expect(getTimelineStepIndex('revision_requested')).toBe(3);
    expect(getTimelineStepIndex('published')).toBe(6);

    const patch = sanitizeClientProfilePatch({
      name: '  Rohan K  ',
      phone: ' +91 98450 21834 ',
      youtubeChannelUrl: ' https://youtube.com/@techtadka ',
    });
    expect(Object.keys(patch).sort()).toEqual(['name', 'phone', 'updatedAt', 'youtubeChannelUrl']);
    expect(patch.name).toBe('Rohan K');
  });
});
