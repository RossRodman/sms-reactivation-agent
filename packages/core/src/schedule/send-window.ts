import { z } from 'zod';
import { addLocalDays, getZonedParts, isValidTimeZone, zonedTimeToUtc } from './zoned-time';

export type SendWindow = {
  timeZone: string;
  start: string;
  end: string;
};

export type SendWindowCheck = { allowed: true } | { allowed: false; nextAt: Date };

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:MM');

function toMinutes(value: string): number {
  const [hours = 0, minutes = 0] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

export const sendWindowSchema: z.ZodType<SendWindow> = z
  .object({
    timeZone: z.string().refine(isValidTimeZone, 'Unknown time zone'),
    start: time,
    end: time,
  })
  .refine((window) => toMinutes(window.start) < toMinutes(window.end), {
    error: 'start must be before end',
    path: ['end'],
  });

export function checkSendWindow(now: Date, window: SendWindow): SendWindowCheck {
  const { timeZone, start, end } = sendWindowSchema.parse(window);
  const startMinutes = toMinutes(start);
  const local = getZonedParts(now, timeZone);
  const minutes = local.hour * 60 + local.minute;
  if (minutes >= startMinutes && minutes < toMinutes(end)) return { allowed: true };
  const date = addLocalDays(local.year, local.month, local.day, minutes < startMinutes ? 0 : 1);
  const [hour = 0, minute = 0] = start.split(':').map(Number);
  return { allowed: false, nextAt: zonedTimeToUtc({ ...date, hour, minute }, timeZone) };
}
