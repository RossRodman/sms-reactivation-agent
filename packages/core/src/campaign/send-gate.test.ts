import { describe, expect, it } from 'vitest';
import { outreachGate, startOfLocalDay } from './send-gate';

const base = {
  now: new Date('2026-12-07T09:00:00Z'),
  timeZone: 'Europe/Kyiv',
  sendFrom: '10:00',
  sendUntil: '19:00',
  autoSend: true,
  hasSender: true,
  lastSuccessfulSyncAt: new Date('2026-12-05T09:00:00Z'),
  maxDataAgeDays: 7,
  sentLastHour: 0,
  sentToday: 0,
  hourlyLimit: 10,
  dailyLimit: 30,
};

describe('outreachGate', () => {
  it('opens with the smaller of the remaining budgets', () => {
    expect(outreachGate({ ...base, sentLastHour: 7, sentToday: 5 })).toEqual({
      ok: true,
      budget: 3,
    });
  });

  it.each([
    [{ autoSend: false }, 'auto_send_off'],
    [{ hasSender: false }, 'no_sender'],
    [{ now: new Date('2026-12-07T06:00:00Z') }, 'outside_window'],
    [{ lastSuccessfulSyncAt: new Date('2026-11-20T09:00:00Z') }, 'stale_data'],
    [{ lastSuccessfulSyncAt: null }, 'stale_data'],
    [{ sentLastHour: 10 }, 'hourly_limit'],
    [{ sentToday: 30 }, 'daily_limit'],
  ])('pauses on %j', (patch, reason) => {
    expect(outreachGate({ ...base, ...patch })).toEqual({ ok: false, reason });
  });
});

describe('startOfLocalDay', () => {
  it('returns local midnight as an instant', () => {
    expect(startOfLocalDay(new Date('2026-12-07T09:00:00Z'), 'Europe/Kyiv').toISOString()).toBe(
      '2026-12-06T22:00:00.000Z',
    );
  });
});
