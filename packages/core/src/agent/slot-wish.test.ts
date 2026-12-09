import { describe, expect, it } from 'vitest';
import { resolveSlotSearch } from './slot-wish';

describe('resolveSlotSearch', () => {
  const limits = {
    now: new Date('2026-12-09T09:30:00Z'),
    timeZone: 'Europe/Kyiv',
    leadMs: 3_600_000,
    nearestDays: 14,
    horizonDays: 30,
  };

  it('searches the local day the client asked for', () => {
    const search = resolveSlotSearch(
      { from: '2026-12-21', to: null, partOfDay: 'morning' },
      limits,
    );
    expect(search.range).toEqual({
      start: new Date('2026-12-20T22:00:00Z'),
      end: new Date('2026-12-21T22:00:00Z'),
    });
    expect(search.partOfDay).toBe('morning');
  });

  it('falls back to the nearest days for past, far or invalid dates', () => {
    for (const from of ['2026-12-01', '2027-03-01', '2026-02-30', 'next week']) {
      const search = resolveSlotSearch({ from, to: null, partOfDay: 'any' }, limits);
      expect(search.range).toEqual(search.nearest);
    }
    expect(resolveSlotSearch(null, limits).range.start).toEqual(new Date('2026-12-09T10:30:00Z'));
  });
});
