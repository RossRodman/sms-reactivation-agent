import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import type { CountryCode, PhoneNumberType } from 'libphonenumber-js/max';

export const DEFAULT_REJECTED_PHONE_TYPES: readonly PhoneNumberType[] = [
  'FIXED_LINE',
  'PREMIUM_RATE',
  'SHARED_COST',
  'VOICEMAIL',
  'PAGER',
  'UAN',
];

export type NormalizePhoneOptions = {
  defaultCountry?: CountryCode | undefined;
  rejectTypes?: readonly PhoneNumberType[] | undefined;
};

export type NormalizedPhone =
  | { ok: true; e164: string; country: CountryCode | undefined; type: PhoneNumberType | undefined }
  | { ok: false; reason: 'invalid' }
  | { ok: false; reason: 'rejected_type'; type: PhoneNumberType };

export function normalizePhone(
  input: string,
  options: NormalizePhoneOptions = {},
): NormalizedPhone {
  const { defaultCountry, rejectTypes = DEFAULT_REJECTED_PHONE_TYPES } = options;
  const parsed = parsePhoneNumberFromString(input, defaultCountry);
  if (!parsed?.isValid()) return { ok: false, reason: 'invalid' };
  const type = parsed.getType();
  if (type !== undefined && rejectTypes.includes(type)) {
    return { ok: false, reason: 'rejected_type', type };
  }
  return { ok: true, e164: parsed.number, country: parsed.country, type };
}
