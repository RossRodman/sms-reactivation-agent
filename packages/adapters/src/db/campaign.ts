import { sql } from 'kysely';
import type { Kysely } from 'kysely';
import type { CampaignCandidate } from '@desk/core';
import type { DB } from './schema';

export async function loadCandidates(
  db: Kysely<DB>,
  businessId: number,
  lapsedBefore: Date,
): Promise<CampaignCandidate[]> {
  const rows = await db
    .selectFrom('clients as c')
    .select((eb) => [
      'c.id',
      'c.last_visit_at',
      'c.sms_consent',
      sql<Date | null>`greatest(${eb.ref('c.next_appointment_at')}, ${eb
        .selectFrom('bookings as b')
        .select((sub) => sub.fn.max('b.slot_start').as('value'))
        .whereRef('b.client_id', '=', 'c.id')
        .where('b.status', 'in', ['pending', 'confirmed'])})`.as('next_appointment_at'),
      eb
        .exists(
          eb
            .selectFrom('opt_outs as o')
            .select('o.phone_e164')
            .whereRef('o.business_id', '=', 'c.business_id')
            .whereRef('o.phone_e164', '=', 'c.phone_e164'),
        )
        .as('opted_out'),
      eb
        .exists(
          eb
            .selectFrom('conversations as v')
            .select('v.id')
            .whereRef('v.client_id', '=', 'c.id')
            .where('v.status', '=', 'waiting'),
        )
        .as('has_active_conversation'),
      eb
        .selectFrom('messages as m')
        .innerJoin('conversations as v', 'v.id', 'm.conversation_id')
        .select(sql<Date | null>`max(coalesce(m.sent_at, m.created_at))`.as('value'))
        .whereRef('v.client_id', '=', 'c.id')
        .where('m.purpose', '=', 'outreach')
        .where('m.status', '<>', 'cancelled')
        .as('last_outreach_at'),
    ])
    .where('c.business_id', '=', businessId)
    .where('c.archived_at', 'is', null)
    .where('c.last_visit_at', '<=', lapsedBefore)
    .execute();
  return rows.map((row) => ({
    clientId: row.id,
    lastVisitAt: row.last_visit_at,
    nextAppointmentAt: row.next_appointment_at,
    optedOut: Boolean(row.opted_out),
    smsConsent: row.sms_consent,
    lastOutreachAt: row.last_outreach_at,
    hasActiveConversation: Boolean(row.has_active_conversation),
  }));
}

export type DraftClient = {
  id: number;
  name: string;
  lastVisitAt: Date | null;
  lastService: string | null;
  lastStaff: string | null;
};

export async function loadDraftClients(
  db: Kysely<DB>,
  businessId: number,
  ids: readonly number[],
): Promise<DraftClient[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .selectFrom('clients')
    .select(['id', 'name', 'last_visit_at', 'last_service', 'last_staff'])
    .where('business_id', '=', businessId)
    .where('id', 'in', ids)
    .execute();
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    lastVisitAt: row.last_visit_at,
    lastService: row.last_service,
    lastStaff: row.last_staff,
  }));
}
