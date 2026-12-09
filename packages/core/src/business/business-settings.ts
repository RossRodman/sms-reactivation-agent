import { z } from 'zod';
import {
  hhmmSchema,
  messagingServiceSidSchema,
  nameSchema,
  optionalPhoneSchema,
  phoneSchema,
  slugSchema,
  timeZoneSchema,
} from './fields';

export const newBusinessSchema = z.object({
  slug: slugSchema,
  name: nameSchema,
  timezone: timeZoneSchema,
});

export const businessProfileSchema = z.object({
  name: nameSchema,
  timezone: timeZoneSchema,
  contactPhone: optionalPhoneSchema,
  slotMinutes: z.coerce.number().int().min(5).max(480),
});

export const twilioSenderSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('none') }),
  z.object({ kind: z.literal('number'), fromNumber: phoneSchema }),
  z.object({ kind: z.literal('service'), messagingServiceSid: messagingServiceSidSchema }),
]);

export const staffMemberSchema = z.object({
  name: nameSchema,
  googleCalendarId: z
    .string()
    .trim()
    .transform((value) => (value === '' ? null : value)),
});

export const shiftSchema = z
  .object({ weekday: z.int().min(1).max(7), from: hhmmSchema, until: hhmmSchema })
  .refine((shift) => shift.from < shift.until, {
    error: 'Start must be before end',
    path: ['until'],
  });

function hasOverlap(shifts: readonly Shift[]): boolean {
  const sorted = [...shifts].sort((a, b) =>
    a.weekday === b.weekday ? a.from.localeCompare(b.from) : a.weekday - b.weekday,
  );
  return sorted.some((shift, index) => {
    const next = sorted[index + 1];
    return next !== undefined && next.weekday === shift.weekday && next.from < shift.until;
  });
}

export const weeklyScheduleSchema = z
  .array(shiftSchema)
  .max(50)
  .refine((shifts) => !hasOverlap(shifts), {
    error: 'Shifts on the same day must not overlap',
  });

export const newOwnerSchema = z.object({
  email: z.email('Enter a valid email').trim().toLowerCase(),
  password: z.string().min(12, 'Use at least 12 characters').max(72),
});

export type NewBusiness = z.infer<typeof newBusinessSchema>;
export type BusinessProfile = z.infer<typeof businessProfileSchema>;
export type TwilioSender = z.infer<typeof twilioSenderSchema>;
export type StaffMember = z.infer<typeof staffMemberSchema>;
export type Shift = z.infer<typeof shiftSchema>;
export type NewOwner = z.infer<typeof newOwnerSchema>;
