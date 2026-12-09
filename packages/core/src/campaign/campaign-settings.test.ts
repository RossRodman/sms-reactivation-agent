import { describe, expect, it } from 'vitest';
import { campaignSettingsSchema } from './campaign-settings';
import { planCampaign } from './campaign-plan';

const footer = 'Reply STOP to opt out';

const valid = {
  autoSend: true,
  messageTemplate: "Hi, it's been a while since your last visit. Want to book a time?",
  inactivityDays: '60',
  cooldownDays: '90',
  sendFrom: '10:00',
  sendUntil: '19:00',
  hourlyLimit: '30',
  dailyLimit: '50',
  maxDataAgeDays: '7',
};

describe('campaignSettingsSchema', () => {
  it('accepts valid settings and enforces the database rules', () => {
    expect(campaignSettingsSchema(footer).parse(valid).inactivityDays).toBe(60);
    const result = campaignSettingsSchema(footer).safeParse({
      ...valid,
      messageTemplate: '  ',
      sendUntil: '09:00',
      hourlyLimit: '80',
    });
    expect(result.error?.issues.map((issue) => issue.path.join('.'))).toEqual(
      expect.arrayContaining(['sendUntil', 'hourlyLimit', 'messageTemplate']),
    );
  });
});

describe('planCampaign', () => {
  it('finds the next run and explains why it would not send', () => {
    const plan = planCampaign({
      now: new Date('2026-12-07T18:00:00Z'),
      timeZone: 'Europe/Kyiv',
      sendFrom: '10:00',
      sendUntil: '19:00',
      lastRunOn: '2026-12-07',
      autoSend: true,
      hasSender: false,
      hasTemplate: true,
      lastSuccessfulSyncAt: new Date('2026-12-01T09:00:00Z'),
      maxDataAgeDays: 7,
    });
    expect(plan.nextRunAt).toEqual(new Date('2026-12-08T08:00:00Z'));
    expect(plan.blockers).toEqual(['no_sender']);
  });
});
