import { MAX_SMS_SEGMENTS, prepareSmsText, sanitizeForGsm7 } from '../sms/gsm7';
import { getZonedParts } from '../schedule/zoned-time';

export type SlotLabelInput = { staffName: string; start: Date; timeZone: string };

function clock(start: Date, timeZone: string): string {
  const { hour, minute } = getZonedParts(start, timeZone);
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${String(twelve)}:${String(minute).padStart(2, '0')} ${suffix}`;
}

export function formatSlotTime(start: Date, timeZone: string): string {
  const day = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(start);
  return `${day} at ${clock(start, timeZone)}`;
}

function fit(text: string): string {
  const prepared = prepareSmsText(text, { maxSegments: MAX_SMS_SEGMENTS });
  if (prepared.ok) return prepared.text;
  return sanitizeForGsm7(text).text.slice(0, 300);
}

function phoneClause(contactPhone: string | null): string {
  return contactPhone === null ? 'contact us directly' : `call us at ${contactPhone}`;
}

export function bookingConfirmation(input: SlotLabelInput): string {
  const when = formatSlotTime(input.start, input.timeZone);
  return fit(`You're booked with ${input.staffName} on ${when}. See you then!`);
}

export function slotOffer(slots: readonly SlotLabelInput[]): string {
  const lines = slots.map(
    (slot, index) =>
      `${String(index + 1)}) ${formatSlotTime(slot.start, slot.timeZone)} with ${slot.staffName}`,
  );
  return fit(`We have these times:\n${lines.join('\n')}\nReply with the one you want.`);
}

export function slotTaken(): string {
  return 'Sorry, that time was just taken.';
}

export function callUs(contactPhone: string | null): string {
  return fit(`Sorry, I cannot help with that by text. Please ${phoneClause(contactPhone)}.`);
}

export function helpReply(contactPhone: string | null): string {
  return fit(`Questions? Please ${phoneClause(contactPhone)}. Reply STOP to opt out.`);
}

export function stopReply(): string {
  return 'You are unsubscribed and will not receive more messages.';
}

export function startReply(): string {
  return 'You are subscribed again. Reply STOP to opt out.';
}

export function noTimesReply(contactPhone: string | null): string {
  return fit(`We have no free times right now. Please ${phoneClause(contactPhone)}.`);
}
