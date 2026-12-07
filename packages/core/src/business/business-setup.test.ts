import { describe, expect, it } from 'vitest';
import { businessSetupSchema } from './business-setup';

const valid = {
  slug: 'fade-studio',
  name: 'Fade Studio',
  timezone: 'Europe/Kyiv',
  twilioFromNumber: '+1 (312) 555-0100',
  staff: [
    {
      name: 'Sam',
      googleCalendarId: 'sam@group.calendar.google.com',
      shifts: [{ weekday: 1, from: '10:00', until: '19:00' }],
    },
  ],
};

describe('businessSetupSchema', () => {
  it('accepts a valid setup and normalizes phones to E.164', () => {
    const setup = businessSetupSchema.parse(valid);
    expect(setup.twilioFromNumber).toBe('+13125550100');
    expect(setup.staff[0]?.shifts).toHaveLength(1);
  });

  it('rejects an unknown time zone and two senders at once', () => {
    const result = businessSetupSchema.safeParse({
      ...valid,
      timezone: 'Mars/Base',
      twilioMessagingServiceSid: 'MG0123456789abcdef0123456789abcdef',
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path.join('.'))).toEqual(
      expect.arrayContaining(['timezone', 'twilioFromNumber']),
    );
  });
});
