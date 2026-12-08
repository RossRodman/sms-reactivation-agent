import type { Kysely } from 'kysely';
import type { GoogleCalendar } from '../google/calendar';
import { listFreeSlots } from './availability';
import { dbViolation } from './errors';
import type { DB } from './schema';

export type BookSlotInput = {
  businessId: number;
  conversationId: number;
  clientId: number;
  staffId: number;
  slotStart: Date;
  slotEnd: Date;
  service?: string | undefined;
};

export type BookSlotResult =
  | { ok: true; bookingId: number; eventId: string }
  | {
      ok: false;
      reason: 'slot_unavailable' | 'already_booked' | 'calendar_error';
      bookingId?: number;
    };

async function insertPending(
  db: Kysely<DB>,
  input: BookSlotInput,
): Promise<number | 'taken' | 'duplicate'> {
  try {
    const row = await db
      .insertInto('bookings')
      .values({
        business_id: input.businessId,
        conversation_id: input.conversationId,
        client_id: input.clientId,
        staff_id: input.staffId,
        slot_start: input.slotStart,
        slot_end: input.slotEnd,
        service: input.service ?? null,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    return row.id;
  } catch (error) {
    const kind = dbViolation(error)?.kind;
    if (kind === 'exclusion') return 'taken';
    if (kind === 'unique') return 'duplicate';
    throw error;
  }
}

async function isStillFree(
  db: Kysely<DB>,
  calendar: GoogleCalendar,
  input: BookSlotInput,
): Promise<boolean> {
  const { slots } = await listFreeSlots(db, calendar, input.businessId, {
    start: input.slotStart,
    end: input.slotEnd,
  });
  return slots.some(
    (slot) =>
      slot.staffId === input.staffId &&
      slot.start.getTime() === input.slotStart.getTime() &&
      slot.end.getTime() === input.slotEnd.getTime(),
  );
}

async function loadEventTarget(db: Kysely<DB>, input: BookSlotInput) {
  const target = await db
    .selectFrom('staff as s')
    .innerJoin('businesses as b', 'b.id', 's.business_id')
    .innerJoin('clients as c', 'c.business_id', 'b.id')
    .select(['s.google_calendar_id', 'b.timezone', 'c.name as client_name'])
    .where('s.id', '=', input.staffId)
    .where('c.id', '=', input.clientId)
    .executeTakeFirstOrThrow();
  if (target.google_calendar_id === null) throw new Error('staff has no calendar');
  return { ...target, calendarId: target.google_calendar_id };
}

export async function bookSlot(
  db: Kysely<DB>,
  calendar: GoogleCalendar,
  input: BookSlotInput,
): Promise<BookSlotResult> {
  if (!(await isStillFree(db, calendar, input))) return { ok: false, reason: 'slot_unavailable' };
  const target = await loadEventTarget(db, input);
  const pending = await insertPending(db, input);
  if (pending === 'taken') return { ok: false, reason: 'slot_unavailable' };
  if (pending === 'duplicate') return { ok: false, reason: 'already_booked' };

  const eventId = `deskbooking${String(pending)}`;
  try {
    await calendar.insertEvent({
      calendarId: target.calendarId,
      eventId,
      summary: `${input.service ?? 'Visit'}: ${target.client_name}`,
      description: `Booked by SMS agent (booking ${String(pending)})`,
      timeZone: target.timezone,
      start: input.slotStart,
      end: input.slotEnd,
    });
  } catch (error) {
    console.error(
      '[calendar] event creation failed:',
      error instanceof Error ? error.message : 'unknown',
    );
    await db
      .updateTable('bookings')
      .set({ status: 'failed' })
      .where('id', '=', pending)
      .execute()
      .catch(() => undefined);
    return { ok: false, reason: 'calendar_error', bookingId: pending };
  }
  await db
    .updateTable('bookings')
    .set({ status: 'confirmed', external_id: eventId })
    .where('id', '=', pending)
    .execute();
  return { ok: true, bookingId: pending, eventId };
}
