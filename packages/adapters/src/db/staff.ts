import type { Kysely } from 'kysely';
import type { Shift, StaffMember } from '@desk/core';
import type { DB } from './schema';

export type StaffWithSchedule = {
  id: number;
  name: string;
  googleCalendarId: string | null;
  active: boolean;
  shifts: Shift[];
};

export async function listStaff(db: Kysely<DB>, businessId: number): Promise<StaffWithSchedule[]> {
  const staff = await db
    .selectFrom('staff')
    .select(['id', 'name', 'google_calendar_id', 'active'])
    .where('business_id', '=', businessId)
    .orderBy('active', 'desc')
    .orderBy('name')
    .execute();
  const hours =
    staff.length === 0
      ? []
      : await db
          .selectFrom('working_hours')
          .select(['staff_id', 'weekday', 'starts_at', 'ends_at'])
          .where(
            'staff_id',
            'in',
            staff.map((member) => member.id),
          )
          .orderBy('weekday')
          .orderBy('starts_at')
          .execute();
  return staff.map((member) => ({
    id: member.id,
    name: member.name,
    googleCalendarId: member.google_calendar_id,
    active: member.active,
    shifts: hours
      .filter((hour) => hour.staff_id === member.id)
      .map((hour) => ({
        weekday: hour.weekday,
        from: hour.starts_at.slice(0, 5),
        until: hour.ends_at.slice(0, 5),
      })),
  }));
}

export async function createStaff(
  db: Kysely<DB>,
  businessId: number,
  member: StaffMember,
): Promise<void> {
  await db
    .insertInto('staff')
    .values({
      business_id: businessId,
      name: member.name,
      google_calendar_id: member.googleCalendarId,
    })
    .execute();
}

export async function updateStaff(
  db: Kysely<DB>,
  businessId: number,
  staffId: number,
  member: StaffMember & { active: boolean },
): Promise<boolean> {
  const result = await db
    .updateTable('staff')
    .set({ name: member.name, google_calendar_id: member.googleCalendarId, active: member.active })
    .where('id', '=', staffId)
    .where('business_id', '=', businessId)
    .executeTakeFirst();
  return result.numUpdatedRows > 0n;
}

export async function replaceSchedule(
  db: Kysely<DB>,
  businessId: number,
  staffId: number,
  shifts: readonly Shift[],
): Promise<boolean> {
  return db.transaction().execute(async (trx) => {
    const owned = await trx
      .selectFrom('staff')
      .select('id')
      .where('id', '=', staffId)
      .where('business_id', '=', businessId)
      .forUpdate()
      .executeTakeFirst();
    if (owned === undefined) return false;
    await trx.deleteFrom('working_hours').where('staff_id', '=', staffId).execute();
    if (shifts.length > 0) {
      await trx
        .insertInto('working_hours')
        .values(
          shifts.map((shift) => ({
            staff_id: staffId,
            weekday: shift.weekday,
            starts_at: shift.from,
            ends_at: shift.until,
          })),
        )
        .execute();
    }
    return true;
  });
}
