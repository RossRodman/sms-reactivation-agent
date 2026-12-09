import { describe, expect, it } from 'vitest';
import { bookingConfirmation, callUs, helpReply, slotOffer } from './canned-replies';
import { checkAgentText, moneyTerms } from './reply-guard';
import { buildReplySchema, fromReplyWire, type ReplyWire } from './reply-schema';

describe('buildReplySchema', () => {
  const schema = buildReplySchema(['s1', 's2']);

  it('accepts only slot ids that the code offered', () => {
    expect(schema.safeParse({ intent: 'book', slotId: 's2' }).success).toBe(true);
    expect(schema.safeParse({ intent: 'book', slotId: 's9' }).success).toBe(false);
    expect(schema.safeParse({ intent: 'offer', slotIds: ['s1', 's9'] }).success).toBe(false);
  });

  it('rejects injected intents and extra free text for booking', () => {
    expect(schema.safeParse({ intent: 'refund', reply: 'ok' }).success).toBe(false);
    expect(schema.safeParse({ intent: 'question' }).success).toBe(false);
  });

  it('rejects a wire answer that books a slot outside the offered list', () => {
    const wire: ReplyWire = { intent: 'book', slotId: 's9', slotIds: [], reply: null };
    expect(schema.safeParse(fromReplyWire(wire)).success).toBe(false);
    expect(schema.safeParse(fromReplyWire({ ...wire, slotId: 's1' })).success).toBe(true);
  });

  it('cannot book when no slots were offered', () => {
    const empty = buildReplySchema([]);
    expect(empty.safeParse({ intent: 'book', slotId: 's1' }).success).toBe(false);
    expect(empty.safeParse({ intent: 'cannot_help' }).success).toBe(true);
  });
});

describe('checkAgentText', () => {
  it('passes plain GSM-7 text', () => {
    expect(checkAgentText('Sure, we are open until 7 PM.')).toMatchObject({ ok: true });
  });

  it.each([
    ['A cut is $20 today', 'money'],
    ['We give 15% off for you', 'money'],
    ['Reply STOP to opt out', 'opt_out_line'],
    ['Привіт, чекаємо вас', 'not_gsm7'],
    ['x'.repeat(400), 'too_long'],
    ['   ', 'empty'],
  ])('rejects %j', (text, reason) => {
    expect(checkAgentText(text)).toEqual({ ok: false, reason });
  });
});

describe('canned replies', () => {
  const start = new Date('2026-12-12T13:00:00Z');

  it('builds GSM-7 confirmations from stored data', () => {
    const text = bookingConfirmation({ staffName: 'Anna', start, timeZone: 'Europe/Kyiv' });
    expect(text).toBe("You're booked with Anna on Sat, Dec 12 at 3:00 PM. See you then!");
    expect(checkAgentText(text)).toMatchObject({ ok: true });
  });

  it('offers numbered slots and includes the contact phone when closing', () => {
    expect(slotOffer([{ staffName: 'Anna', start, timeZone: 'Europe/Kyiv' }])).toContain('1) Sat');
    expect(callUs('+380441234567')).toContain('+380441234567');
    expect(helpReply(null)).toContain('contact us');
  });
});

describe('moneyTerms', () => {
  it('lets outreach repeat only the money terms of the template', () => {
    const allowed = new Set(moneyTerms('Haircut from $25'));
    expect(moneyTerms('Cuts are still from $ 25.').every((term) => allowed.has(term))).toBe(true);
    expect(moneyTerms('Come back for 50% off!').every((term) => allowed.has(term))).toBe(false);
    expect(moneyTerms('Now just $20').every((term) => allowed.has(term))).toBe(false);
  });
});
