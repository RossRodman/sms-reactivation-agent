import { MAX_SMS_SEGMENTS, prepareSmsText } from '../sms/gsm7';

export type AgentTextCheck =
  | { ok: true; text: string; segments: number }
  | { ok: false; reason: 'empty' | 'too_long' | 'not_gsm7' | 'money' | 'opt_out_line' };

const MONEY =
  /[$€£¥₴]|\b\d+(?:[.,]\d+)?\s*(?:usd|eur|gbp|uah|dollars?|euros?|pounds?|bucks)\b|%|\b(?:price|prices|cost|costs|discount|discounts|coupon|promo|promotion|voucher|offer code)\b/i;

const OPT_OUT_LINE = /\b(?:reply|text|send)\s+"?stop\b|\bopt[- ]?out\b|\bunsubscribe\b/i;

const MONEY_TERMS =
  /[$€£¥₴]\s*\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?\s*(?:%|(?:usd|eur|gbp|uah|dollars?|euros?|pounds?|bucks)\b)|[$€£¥₴%]|\b(?:price|prices|cost|costs|discount|discounts|coupon|promo|promotion|voucher|offer code)\b/gi;

export const containsMoney = (text: string): boolean => MONEY.test(text);

export const moneyTerms = (text: string): string[] =>
  Array.from(text.matchAll(MONEY_TERMS), (match) =>
    match[0].toLowerCase().replace(/\s+/g, '').replace(',', '.'),
  );

export const containsOptOutLine = (text: string): boolean => OPT_OUT_LINE.test(text);

export function checkAgentText(text: string): AgentTextCheck {
  if (containsMoney(text)) return { ok: false, reason: 'money' };
  if (containsOptOutLine(text)) return { ok: false, reason: 'opt_out_line' };
  const prepared = prepareSmsText(text, { maxSegments: MAX_SMS_SEGMENTS });
  if (prepared.removed.some((part) => /\p{L}/u.test(part))) {
    return { ok: false, reason: 'not_gsm7' };
  }
  if (!prepared.ok) return { ok: false, reason: prepared.reason };
  return { ok: true, text: prepared.text, segments: prepared.segments };
}
