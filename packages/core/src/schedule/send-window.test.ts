import { describe, expect, it } from 'vitest';
import { checkSendWindow, sendWindowSchema } from './send-window';
import type { SendWindow } from './send-window';

const window: SendWindow = { timeZone: 'America/Chicago', start: '09:00', end: '20:00' };

describe('checkSendWindow', () => {
  it.each([
    ['inside', '2026-12-02T23:30:00Z', null],
    ['late evening', '2026-12-03T04:15:00Z', '2026-12-03T15:00:00Z'],
    ['spring forward', '2027-03-14T04:00:00Z', '2027-03-14T14:00:00Z'],
  ])('%s', (_, now, nextAt) => {
    expect(checkSendWindow(new Date(now), window)).toEqual(
      nextAt === null ? { allowed: true } : { allowed: false, nextAt: new Date(nextAt) },
    );
  });
});

describe('sendWindowSchema', () => {
  it.each([{ start: '20:00', end: '09:00' }, { timeZone: 'Europe/Kiev2' }])(
    'rejects %j',
    (override) => {
      expect(sendWindowSchema.safeParse({ ...window, ...override }).success).toBe(false);
    },
  );
});
