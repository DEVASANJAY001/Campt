import { describe, expect, it } from 'vitest';
import { stripUndefinedDeep } from './firestoreClean';

describe('stripUndefinedDeep', () => {
  it('recursively strips undefined keys from nested objects and arrays', () => {
    const input = {
      id: 'vid-1',
      title: 'Test Video',
      scheduledTime: '18:00',
      publishingNotes: undefined,
      scheduleHistory: [
        {
          id: 'sh-1',
          action: 'scheduled',
          previousDate: undefined,
          previousTime: undefined,
          newDate: '2026-12-25',
          newTime: '18:00',
          reason: undefined,
        },
      ],
    };

    const cleaned = stripUndefinedDeep(input);
    expect('publishingNotes' in cleaned).toBe(false);
    expect(cleaned.scheduleHistory).toHaveLength(1);
    expect('previousDate' in cleaned.scheduleHistory[0]).toBe(false);
    expect('previousTime' in cleaned.scheduleHistory[0]).toBe(false);
    expect('reason' in cleaned.scheduleHistory[0]).toBe(false);
    expect(cleaned.scheduleHistory[0].newDate).toBe('2026-12-25');
  });

  it('preserves primitives, nulls, zeros, false, and empty strings', () => {
    const input = { count: 0, active: false, note: '', deletedAt: null, nested: { a: undefined, b: 1 } };
    expect(stripUndefinedDeep(input)).toEqual({
      count: 0,
      active: false,
      note: '',
      deletedAt: null,
      nested: { b: 1 },
    });
  });
});
