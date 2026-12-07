import { z } from 'zod';
import { normalizePhone } from '../phone/phone';
import { isValidTimeZone } from '../schedule/zoned-time';

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:MM');

const phone = z.string().transform((value, ctx) => {
  const result = normalizePhone(value, { rejectTypes: [] });
  if (result.ok) return result.e164;
  ctx.addIssue({ code: 'custom', message: 'Expected a phone number in international format' });
  return z.NEVER;
});

const shiftSchema = z
  .object({ weekday: z.int().min(1).max(7), from: hhmm, until: hhmm })
  .refine((shift) => shift.from < shift.until, {
    error: 'from must be before until',
    path: ['until'],
  });

function hasOverlap(shifts: readonly z.infer<typeof shiftSchema>[]): boolean {
  const sorted = [...shifts].sort((a, b) =>
    a.weekday === b.weekday ? a.from.localeCompare(b.from) : a.weekday - b.weekday,
  );
  return sorted.some((shift, index) => {
    const next = sorted[index + 1];
    return next !== undefined && next.weekday === shift.weekday && next.from < shift.until;
  });
}

const staffSchema = z.object({
  name: z.string().trim().min(1),
  googleCalendarId: z.string().trim().min(1),
  shifts: z.array(shiftSchema).refine((shifts) => !hasOverlap(shifts), {
    error: 'Shifts on the same weekday must not overlap',
  }),
});

export const businessSetupSchema = z
  .object({
    slug: z
      .string()
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Expected lowercase words joined by hyphens'),
    name: z.string().trim().min(1),
    timezone: z.string().refine(isValidTimeZone, 'Unknown time zone'),
    twilioFromNumber: phone.optional(),
    twilioMessagingServiceSid: z
      .string()
      .regex(/^MG[0-9a-fA-F]{32}$/, 'Expected an MG… SID')
      .optional(),
    contactPhone: phone.optional(),
    staff: z.array(staffSchema).min(1),
  })
  .refine(
    (setup) =>
      setup.twilioFromNumber === undefined || setup.twilioMessagingServiceSid === undefined,
    {
      error: 'Set at most one of twilioFromNumber or twilioMessagingServiceSid',
      path: ['twilioFromNumber'],
    },
  )
  .refine(
    (setup) => new Set(setup.staff.map((member) => member.name)).size === setup.staff.length,
    {
      error: 'Staff names must be unique',
      path: ['staff'],
    },
  );

export type BusinessSetup = z.infer<typeof businessSetupSchema>;
export type StaffSetup = BusinessSetup['staff'][number];
