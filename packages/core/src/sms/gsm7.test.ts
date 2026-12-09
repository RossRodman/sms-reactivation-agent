import { describe, expect, it } from 'vitest';
import { countSegments, prepareSmsText, sanitizeForGsm7 } from './gsm7';

const a = (n: number): string => 'a'.repeat(n);

describe('sanitizeForGsm7', () => {
  it.each([
    ['It’s “great” — see you…', 'It\'s "great" - see you...', []],
    ['Hello\tFrançois, café', 'Hello Francois, café', []],
    ['See you 👋 привіт', 'See you', ['👋', 'п', 'р', 'и', 'в', 'і', 'т']],
  ])('%j -> %j', (input, text, removed) => {
    expect(sanitizeForGsm7(input)).toEqual({ text, removed });
  });
});

describe('countSegments', () => {
  it.each([
    [a(160), 1],
    [a(161), 2],
    [`${a(151)}€${a(151)}`, 3],
  ])('%#: %i segments', (text, segments) => {
    expect(countSegments(text)).toBe(segments);
  });

  it('throws outside GSM-7', () => {
    expect(() => countSegments('привіт')).toThrow(RangeError);
  });
});

describe('prepareSmsText', () => {
  const footer = 'Reply STOP to opt out';

  it('appends the footer and counts it', () => {
    expect(prepareSmsText(a(150), { maxSegments: 2, footer })).toEqual({
      ok: true,
      text: `${a(150)}\n${footer}`,
      segments: 2,
      removed: [],
    });
    expect(prepareSmsText(a(150), { maxSegments: 1, footer })).toMatchObject({
      ok: false,
      reason: 'too_long',
    });
  });

  it('returns empty when nothing is left', () => {
    expect(prepareSmsText('👋 привіт', { maxSegments: 2, footer })).toMatchObject({
      ok: false,
      reason: 'empty',
    });
  });

  it('throws on invalid configuration', () => {
    expect(() => prepareSmsText('hi', { maxSegments: 2, footer: 'Stop 🙏' })).toThrow(RangeError);
    expect(() => prepareSmsText('hi', { maxSegments: 0 })).toThrow(RangeError);
  });
});
