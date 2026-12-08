import { z } from 'zod';
import { normalizePhone } from '../phone/phone';
import { zonedTimeToUtc } from '../schedule/zoned-time';

export type ClientRecord = {
  externalId: string;
  name: string;
  phoneE164: string;
  lastVisitAt: Date | null;
  lastService: string | null;
  lastStaff: string | null;
  nextAppointmentAt: Date | null;
  smsConsent: boolean;
};

export type RejectedRow = { row: number; externalId: string | null; reason: string };

export type PreparedClientImport = { clients: ClientRecord[]; rejected: RejectedRow[] };

export type ClientImportPreview = {
  accepted: number;
  withoutConsent: number;
  rejected: RejectedRow[];
  archived: number;
};

const optionalText = z
  .string()
  .optional()
  .transform((value) => (value === undefined || value.trim() === '' ? null : value.trim()));

const CONSENT_VALUES: Readonly<Record<string, boolean>> = {
  yes: true,
  y: true,
  true: true,
  '1': true,
  no: false,
  n: false,
  false: false,
  '0': false,
};

const consentSchema = z
  .string({ error: 'sms_consent is required (yes or no)' })
  .transform((value, ctx) => {
    const consent = CONSENT_VALUES[value.trim().toLowerCase()];
    if (consent !== undefined) return consent;
    ctx.addIssue({ code: 'custom', message: 'sms_consent must be yes or no' });
    return z.NEVER;
  });

const rowSchema = z.object({
  external_id: z.string().trim().min(1, 'external_id is required'),
  name: z.string().trim().min(1, 'name is required'),
  phone: z.string().trim().min(1, 'phone is required'),
  last_visit_at: optionalText,
  last_service: optionalText,
  last_staff: optionalText,
  next_appointment_at: optionalText,
  sms_consent: consentSchema,
});

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const WITH_OFFSET = /T.+(Z|[+-]\d{2}:?\d{2})$/;

function parseInstant(value: string | null, timeZone: string): Date | null | 'invalid' {
  if (value === null) return null;
  const dateOnly = DATE_ONLY.exec(value);
  if (dateOnly) {
    const [year = 0, month = 0, day = 0] = dateOnly.slice(1).map(Number);
    const check = new Date(Date.UTC(year, month - 1, day));
    if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return 'invalid';
    return zonedTimeToUtc({ year, month, day, hour: 0, minute: 0 }, timeZone);
  }
  if (!WITH_OFFSET.test(value)) return 'invalid';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'invalid' : date;
}

function toRecord(
  raw: Readonly<Record<string, string | undefined>>,
  timeZone: string,
): ClientRecord | string {
  const parsed = rowSchema.safeParse(raw);
  if (!parsed.success) return parsed.error.issues.map((issue) => issue.message).join('; ');
  const row = parsed.data;
  const phone = normalizePhone(row.phone);
  if (!phone.ok) {
    return phone.reason === 'invalid'
      ? 'phone is not a valid international number'
      : `phone type ${phone.type} cannot receive SMS`;
  }
  const lastVisitAt = parseInstant(row.last_visit_at, timeZone);
  if (lastVisitAt === 'invalid') return 'last_visit_at must be YYYY-MM-DD or ISO 8601 with offset';
  const nextAppointmentAt = parseInstant(row.next_appointment_at, timeZone);
  if (nextAppointmentAt === 'invalid') {
    return 'next_appointment_at must be YYYY-MM-DD or ISO 8601 with offset';
  }
  return {
    externalId: row.external_id,
    name: row.name,
    phoneE164: phone.e164,
    lastVisitAt,
    lastService: row.last_service,
    lastStaff: row.last_staff,
    nextAppointmentAt,
    smsConsent: row.sms_consent,
  };
}

function visitTime(client: ClientRecord): number {
  return client.lastVisitAt?.getTime() ?? Number.NEGATIVE_INFINITY;
}

export function prepareClientImport(
  rows: readonly Readonly<Record<string, string | undefined>>[],
  options: { timeZone: string },
): PreparedClientImport {
  const rejected: RejectedRow[] = [];
  const byExternalId = new Map<string, { row: number; client: ClientRecord }>();
  rows.forEach((raw, index) => {
    const row = index + 2;
    const result = toRecord(raw, options.timeZone);
    const externalId = raw.external_id?.trim() || null;
    if (typeof result === 'string') rejected.push({ row, externalId, reason: result });
    else if (byExternalId.has(result.externalId)) {
      rejected.push({ row, externalId, reason: 'duplicate external_id in file' });
    } else byExternalId.set(result.externalId, { row, client: result });
  });
  const byPhone = new Map<string, { row: number; client: ClientRecord }>();
  for (const entry of byExternalId.values()) {
    const kept = byPhone.get(entry.client.phoneE164);
    if (kept === undefined) {
      byPhone.set(entry.client.phoneE164, entry);
      continue;
    }
    const [winner, loser] =
      visitTime(entry.client) > visitTime(kept.client) ? [entry, kept] : [kept, entry];
    byPhone.set(entry.client.phoneE164, winner);
    rejected.push({
      row: loser.row,
      externalId: loser.client.externalId,
      reason: `duplicate phone, kept external_id ${winner.client.externalId}`,
    });
  }
  rejected.sort((a, b) => a.row - b.row);
  return { clients: [...byPhone.values()].map((entry) => entry.client), rejected };
}

export function previewClientImport(
  prepared: PreparedClientImport,
  activeExternalIds: readonly string[],
): ClientImportPreview {
  const inFile = new Set(prepared.clients.map((client) => client.externalId));
  return {
    accepted: prepared.clients.length,
    withoutConsent: prepared.clients.filter((client) => !client.smsConsent).length,
    rejected: prepared.rejected,
    archived: activeExternalIds.filter((externalId) => !inFile.has(externalId)).length,
  };
}
