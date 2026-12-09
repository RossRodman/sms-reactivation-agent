import type { Kysely, Selectable } from 'kysely';
import type { BusinessProfile, NewBusiness, TwilioSender } from '@desk/core';
import type { Businesses, DB } from './schema';

export type Business = Omit<Selectable<Businesses>, 'send_from' | 'send_until'> & {
  send_from: string;
  send_until: string;
};

const toHhmm = (value: string) => value.slice(0, 5);

function toBusiness(row: Selectable<Businesses>): Business {
  return { ...row, send_from: toHhmm(row.send_from), send_until: toHhmm(row.send_until) };
}

export async function findBusinessBySlug(
  db: Kysely<DB>,
  slug: string,
): Promise<Business | undefined> {
  const row = await db
    .selectFrom('businesses')
    .selectAll()
    .where('slug', '=', slug)
    .executeTakeFirst();
  return row === undefined ? undefined : toBusiness(row);
}

export async function listAutoSendBusinesses(db: Kysely<DB>): Promise<Business[]> {
  const rows = await db
    .selectFrom('businesses')
    .selectAll()
    .where('auto_send', '=', true)
    .orderBy('id')
    .execute();
  return rows.map(toBusiness);
}

export type BusinessSummary = {
  id: number;
  slug: string;
  name: string;
  timezone: string;
  hasSender: boolean;
  owners: number;
  activeClients: number;
};

export async function listBusinesses(
  db: Kysely<DB>,
  onlyIds?: readonly number[],
): Promise<BusinessSummary[]> {
  if (onlyIds?.length === 0) return [];
  let query = db
    .selectFrom('businesses as b')
    .select((eb) => [
      'b.id',
      'b.slug',
      'b.name',
      'b.timezone',
      'b.twilio_from_number',
      'b.twilio_messaging_service_sid',
      eb
        .selectFrom('business_members as m')
        .select((sub) => sub.fn.countAll<string>().as('n'))
        .whereRef('m.business_id', '=', 'b.id')
        .as('owners'),
      eb
        .selectFrom('clients as c')
        .select((sub) => sub.fn.countAll<string>().as('n'))
        .whereRef('c.business_id', '=', 'b.id')
        .where('c.archived_at', 'is', null)
        .as('active_clients'),
    ])
    .orderBy('b.name');
  if (onlyIds !== undefined) query = query.where('b.id', 'in', onlyIds);
  const rows = await query.execute();
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    timezone: row.timezone,
    hasSender: row.twilio_from_number !== null || row.twilio_messaging_service_sid !== null,
    owners: Number(row.owners ?? 0),
    activeClients: Number(row.active_clients ?? 0),
  }));
}

export async function createBusiness(db: Kysely<DB>, input: NewBusiness): Promise<void> {
  await db
    .insertInto('businesses')
    .values({ slug: input.slug, name: input.name, timezone: input.timezone })
    .execute();
}

export async function updateBusinessProfile(
  db: Kysely<DB>,
  businessId: number,
  profile: BusinessProfile,
): Promise<void> {
  await db
    .updateTable('businesses')
    .set({
      name: profile.name,
      timezone: profile.timezone,
      contact_phone: profile.contactPhone,
      slot_minutes: profile.slotMinutes,
    })
    .where('id', '=', businessId)
    .execute();
}

export async function updateTwilioSender(
  db: Kysely<DB>,
  businessId: number,
  sender: TwilioSender,
): Promise<void> {
  await db
    .updateTable('businesses')
    .set({
      twilio_from_number: sender.kind === 'number' ? sender.fromNumber : null,
      twilio_messaging_service_sid: sender.kind === 'service' ? sender.messagingServiceSid : null,
    })
    .where('id', '=', businessId)
    .execute();
}
