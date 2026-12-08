import { describe, expect, it } from 'vitest';
import { selectRecipients } from './select-recipients';
import type { CampaignCandidate } from './select-recipients';

const now = new Date('2026-12-07T10:00:00Z');
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000);

const candidate = (clientId: number, overrides: Partial<CampaignCandidate> = {}) => ({
  clientId,
  lastVisitAt: daysAgo(70),
  nextAppointmentAt: null,
  optedOut: false,
  smsConsent: true,
  lastOutreachAt: null,
  hasActiveConversation: false,
  ...overrides,
});

describe('selectRecipients', () => {
  it('picks lapsed clients, most recently lapsed first, and explains every skip', () => {
    const result = selectRecipients(
      [
        candidate(1, { lastVisitAt: daysAgo(90) }),
        candidate(2, { lastVisitAt: daysAgo(61) }),
        candidate(3, { lastVisitAt: daysAgo(30) }),
        candidate(4, { optedOut: true }),
        candidate(5, { lastOutreachAt: daysAgo(20) }),
        candidate(6, { nextAppointmentAt: daysAgo(-3) }),
        candidate(7, { lastVisitAt: daysAgo(120) }),
        candidate(8, { smsConsent: false }),
      ],
      { now, inactivityDays: 60, cooldownDays: 90, dailyLimit: 2 },
    );
    expect(result.recipients).toEqual([2, 1]);
    expect(result.lapsed).toBe(7);
    expect(result.skipped).toEqual({
      no_consent: 1,
      upcoming_appointment: 1,
      opted_out: 1,
      cooldown: 1,
      active_conversation: 0,
      daily_limit: 1,
    });
  });
});
