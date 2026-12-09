import type { Kysely } from 'kysely';
import { computeFreeSlots } from '@desk/core';
import type { Interval } from '@desk/core';
import type { GoogleCalendar } from '../google/calendar';
import type { DB } from './schema';

export type FreeSlot = { staffId: number; staffName: string; start: Date; end: Date };

export type FreeSlots = {
  slots: FreeSlot[];
  unavailable: { staffId: number; reason: string }[];
};

type StaffRow = { id: number; name: string; calendarId: string };

async function loadStaff(db: Kysely<DB>, businessId: number): Promise<StaffRow[]> {
  const rows = await db
    .selectFrom('staff')
    .select(['id', 'name', 'google_calendar_id'])
    .where('business_id', '=', businessId)
    .where('active', '=', true)
    .where('google_calendar_id', 'is not', null)
    .orderBy('id')
    .execute();
  return rows.flatMap((row) =>
    row.google_calendar_id === null
      ? []
      : [{ id: row.id, name: row.name, calendarId: row.google_calendar_id }],
  );
}

async function loadLocalBusy(
  db: Kysely<DB>,
  staffIds: number[],
  range: Interval,
): Promise<Map<number, Interval[]>> {
  const [timeOff, bookings] = await Promise.all([
    db
      .selectFrom('time_off')
      .select(['staff_id', 'starts_at as start', 'ends_at as end'])
      .where('staff_id', 'in', staffIds)
      .where('starts_at', '<', range.end)
      .where('ends_at', '>', range.start)
      .execute(),
    db
      .selectFrom('bookings')
      .select(['staff_id', 'slot_start as start', 'slot_end as end'])
      .where('staff_id', 'in', staffIds)
      .where('status', 'in', ['pending', 'confirmed'])
      .where('slot_start', '<', range.end)
      .where('slot_end', '>', range.start)
      .execute(),
  ]);
  const busy = new Map<number, Interval[]>();
  for (const row of [...timeOff, ...bookings]) {
    busy.set(row.staff_id, [...(busy.get(row.staff_id) ?? []), { start: row.start, end: row.end }]);
  }
  return busy;
}

export async function listFreeSlots(
  db: Kysely<DB>,
  calendar: GoogleCalendar,
  businessId: number,
  range: Interval,
): Promise<FreeSlots> {
  const business = await db
    .selectFrom('businesses')
    .select(['timezone', 'slot_minutes'])
    .where('id', '=', businessId)
    .executeTakeFirstOrThrow();
  const staff = await loadStaff(db, businessId);
  if (staff.length === 0) return { slots: [], unavailable: [] };
  const staffIds = staff.map((member) => member.id);
  const [hours, localBusy, remoteBusy] = await Promise.all([
    db
      .selectFrom('working_hours')
      .select(['staff_id', 'weekday', 'starts_at', 'ends_at'])
      .where('staff_id', 'in', staffIds)
      .execute(),
    loadLocalBusy(db, staffIds, range),
    calendar.freeBusy(
      staff.map((member) => member.calendarId),
      range,
    ),
  ]);
  const result: FreeSlots = { slots: [], unavailable: [] };
  for (const member of staff) {
    const remote = remoteBusy.get(member.calendarId);
    if (remote?.ok !== true) {
      result.unavailable.push({ staffId: member.id, reason: remote?.reason ?? 'missing' });
      continue;
    }
    const free = computeFreeSlots({
      timeZone: business.timezone,
      workingHours: hours
        .filter((row) => row.staff_id === member.id)
        .map((row) => ({ weekday: row.weekday, start: row.starts_at, end: row.ends_at })),
      busy: [...remote.busy, ...(localBusy.get(member.id) ?? [])],
      from: range.start,
      to: range.end,
      slotMinutes: business.slot_minutes,
    });
    for (const slot of free) {
      result.slots.push({ staffId: member.id, staffName: member.name, ...slot });
    }
  }
  result.slots.sort((a, b) => a.start.getTime() - b.start.getTime());
  return result;
}
