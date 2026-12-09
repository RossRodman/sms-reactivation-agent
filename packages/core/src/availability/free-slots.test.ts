import { describe, expect, it } from 'vitest';
import { computeFreeSlots } from './free-slots';

const base = {
  timeZone: 'America/Chicago',
  workingHours: [{ weekday: 1, start: '09:00', end: '12:00' }],
  busy: [],
  slotMinutes: 60,
};
const monday = {
  from: new Date('2026-12-07T00:00:00Z'),
  to: new Date('2026-12-08T06:00:00Z'),
};

const starts = (slots: { start: Date }[]): string[] => slots.map((s) => s.start.toISOString());

describe('computeFreeSlots', () => {
  it('cuts working hours into slots in the business time zone', () => {
    expect(starts(computeFreeSlots({ ...base, ...monday }))).toEqual([
      '2026-12-07T15:00:00.000Z',
      '2026-12-07T16:00:00.000Z',
      '2026-12-07T17:00:00.000Z',
    ]);
  });

  it('removes slots overlapping busy time', () => {
    const busy = [
      { start: new Date('2026-12-07T16:30:00Z'), end: new Date('2026-12-07T17:00:00Z') },
    ];
    expect(starts(computeFreeSlots({ ...base, ...monday, busy }))).toEqual([
      '2026-12-07T15:00:00.000Z',
      '2026-12-07T17:00:00.000Z',
    ]);
  });

  it('drops slots that start before the range', () => {
    const from = new Date('2026-12-07T16:00:01Z');
    expect(starts(computeFreeSlots({ ...base, ...monday, from }))).toEqual([
      '2026-12-07T17:00:00.000Z',
    ]);
  });

  it('skips days without working hours', () => {
    const tuesday = {
      from: new Date('2026-12-08T00:00:00Z'),
      to: new Date('2026-12-09T00:00:00Z'),
    };
    expect(computeFreeSlots({ ...base, ...tuesday })).toEqual([]);
  });

  it('keeps local hours across a DST change', () => {
    const week = { from: new Date('2027-03-08T00:00:00Z'), to: new Date('2027-03-16T00:00:00Z') };
    const result = computeFreeSlots({
      ...base,
      ...week,
      workingHours: [{ weekday: 7, start: '09:00', end: '10:00' }],
    });
    expect(starts(result)).toEqual(['2027-03-14T14:00:00.000Z']);
  });
});
