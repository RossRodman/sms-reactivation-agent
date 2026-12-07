import { describe, expect, it } from 'vitest';
import { campaignDue } from './campaign-due';

const base = {
  timeZone: 'Europe/Kyiv',
  sendFrom: '10:00',
  sendUntil: '19:00',
  lastRunOn: '2026-12-06',
  lastSuccessfulSyncAt: new Date('2026-12-05T09:00:00Z'),
  maxDataAgeDays: 7,
};

describe('campaignDue', () => {
  it('runs once per local day inside the window and pauses on stale data', () => {
    const morning = new Date('2026-12-07T08:30:00Z');
    expect(campaignDue({ ...base, now: morning })).toEqual({ due: true, runOn: '2026-12-07' });
    expect(campaignDue({ ...base, now: morning, lastRunOn: '2026-12-07' })).toEqual({
      due: false,
      reason: 'already_ran',
    });
    expect(campaignDue({ ...base, now: new Date('2026-12-07T06:00:00Z') })).toEqual({
      due: false,
      reason: 'outside_window',
    });
    expect(
      campaignDue({
        ...base,
        now: morning,
        lastSuccessfulSyncAt: new Date('2026-11-20T09:00:00Z'),
      }),
    ).toEqual({ due: false, reason: 'stale_data' });
  });
});
