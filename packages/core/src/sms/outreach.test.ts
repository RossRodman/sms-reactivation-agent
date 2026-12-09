import { describe, expect, it } from 'vitest';
import { campaignSettingsSchema } from '../campaign/campaign-settings';
import { draftOutreach } from './outreach';

const footer = 'Reply STOP to opt out';

const settings = (messageTemplate: string) =>
  campaignSettingsSchema(footer).safeParse({
    autoSend: false,
    messageTemplate,
    inactivityDays: 60,
    cooldownDays: 90,
    sendFrom: '10:00',
    sendUntil: '19:00',
    hourlyLimit: 30,
    dailyLimit: 50,
    maxDataAgeDays: 7,
  }).success;

describe('draftOutreach', () => {
  it('counts the opt-out line and agrees with the saved settings', () => {
    const short = draftOutreach('Hi! Want to book a time this week?', footer);
    expect(short.text).toBe(`Hi! Want to book a time this week?\n${footer}`);
    expect(short.segments).toBe(1);
    expect(settings(short.body)).toBe(true);

    const body = 'a'.repeat(short.maxChars - footer.length);
    expect(draftOutreach(body, footer).tooLong).toBe(true);
    expect(settings(body)).toBe(false);

    const curly = draftOutreach('It’s been a while', footer);
    expect(curly.clean).toBe(false);
    expect(curly.changes).toContainEqual({ from: '’', to: "'" });
    expect(settings('It’s been a while')).toBe(false);
  });
});
