import { expect, it } from 'vitest';
import { normalizePhone } from './phone';

it.each([
  ['(415) 555-0100', { ok: true, e164: '+14155550100' }],
  ['+44 20 7183 8750', { ok: false, reason: 'rejected_type', type: 'FIXED_LINE' }],
  ['+1 555', { ok: false, reason: 'invalid' }],
])('%s', (input, expected) => {
  expect(normalizePhone(input, { defaultCountry: 'US' })).toMatchObject(expected);
});

it('does not guess the country', () => {
  expect(normalizePhone('4155550100')).toEqual({ ok: false, reason: 'invalid' });
});

it('lets landlines through when rejectTypes is empty', () => {
  expect(normalizePhone('+44 20 7183 8750', { rejectTypes: [] })).toMatchObject({ ok: true });
});
