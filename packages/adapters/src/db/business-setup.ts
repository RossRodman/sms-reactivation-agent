import type { Kysely } from 'kysely';
import type { BusinessSetup, StaffSetup } from '@desk/core';
import type { DB } from './schema';

export type AppliedBusinessSetup = { businessId: number; staffIds: number[] };

async function upsertBusiness(db: Kysely<DB>, setup: BusinessSetup): Promise<number> {
  const row = await db
    .insertInto('businesses')
    .values({
      slug: setup.slug,
      name: setup.name,
      timezone: setup.timezone,
      twilio_from_number: setup.twilioFromNumber ?? null,
      twilio_messaging_service_sid: setup.twilioMessagingServiceSid ?? null,
      contact_phone: setup.contactPhone ?? null,
    })
    .onConflict((conflict) =>
      conflict.column('slug').doUpdateSet((eb) => ({
        name: eb.ref('excluded.name'),
        timezone: eb.ref('excluded.timezone'),
        twilio_from_number: eb.ref('excluded.twilio_from_number'),
        twilio_messaging_service_sid: eb.ref('excluded.twilio_messaging_service_sid'),
        contact_phone: eb.ref('excluded.contact_phone'),
      })),
    )
    .returning('id')
    .executeTakeFirstOrThrow();
  return row.id;
}

async function upsertStaff(
  db: Kysely<DB>,
  businessId: number,
  member: StaffSetup,
): Promise<number> {
  const row = await db
    .insertInto('staff')
    .values({
      business_id: businessId,
      name: member.name,
      google_calendar_id: member.googleCalendarId,
    })
    .onConflict((conflict) =>
      conflict.columns(['business_id', 'name']).doUpdateSet((eb) => ({
        google_calendar_id: eb.ref('excluded.google_calendar_id'),
        active: true,
      })),
    )
    .returning('id')
    .executeTakeFirstOrThrow();
  await db.deleteFrom('working_hours').where('staff_id', '=', row.id).execute();
  if (member.shifts.length > 0) {
    await db
      .insertInto('working_hours')
      .values(
        member.shifts.map((shift) => ({
          staff_id: row.id,
          weekday: shift.weekday,
          starts_at: shift.from,
          ends_at: shift.until,
        })),
      )
      .execute();
  }
  return row.id;
}

export async function applyBusinessSetup(
  db: Kysely<DB>,
  setup: BusinessSetup,
): Promise<AppliedBusinessSetup> {
  return db.transaction().execute(async (trx) => {
    const businessId = await upsertBusiness(trx, setup);
    const staffIds: number[] = [];
    for (const member of setup.staff) staffIds.push(await upsertStaff(trx, businessId, member));
    await trx
      .updateTable('staff')
      .set({ active: false })
      .where('business_id', '=', businessId)
      .where('id', 'not in', staffIds)
      .execute();
    return { businessId, staffIds };
  });
}
