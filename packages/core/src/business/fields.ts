import { z } from 'zod';
import { normalizePhone } from '../phone/phone';
import { isValidTimeZone } from '../schedule/zoned-time';

export const hhmmSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:MM');

export const slugSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, digits and single hyphens');

export const nameSchema = z.string().trim().min(1, 'Required').max(120);

export const timeZoneSchema = z.string().refine(isValidTimeZone, 'Unknown time zone');

function toE164(value: string, ctx: z.RefinementCtx): string {
  const result = normalizePhone(value, { rejectTypes: [] });
  if (result.ok) return result.e164;
  ctx.addIssue({ code: 'custom', message: 'Enter the number in international format (+1…)' });
  return z.NEVER;
}

export const phoneSchema = z.string().transform(toE164);

export const optionalPhoneSchema = z
  .string()
  .trim()
  .transform((value, ctx) => (value === '' ? null : toE164(value, ctx)));

export const messagingServiceSidSchema = z
  .string()
  .trim()
  .regex(/^MG[0-9a-fA-F]{32}$/, 'Expected an MG… SID');
