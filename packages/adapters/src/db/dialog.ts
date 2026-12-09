import type { Kysely } from 'kysely';
import { applyOptOut } from './opt-out';
import type { DB } from './schema';

export type DialogTurn = { direction: 'in' | 'out'; body: string };

export type DialogContext = {
  businessId: number;
  businessName: string;
  contactPhone: string | null;
  timeZone: string;
  slotMinutes: number;
  conversationId: number;
  conversationStatus: string;
  clientId: number;
  clientName: string;
  clientPhone: string;
  optedOut: boolean;
  history: DialogTurn[];
  activeBooking: { id: number; staffId: number; staffName: string; start: Date } | null;
};

const HISTORY_LIMIT = 20;

export async function loadDialogContext(
  db: Kysely<DB>,
  businessId: number,
  conversationId: number,
): Promise<DialogContext> {
  const head = await db
    .selectFrom('conversations as v')
    .innerJoin('businesses as b', 'b.id', 'v.business_id')
    .innerJoin('clients as c', 'c.id', 'v.client_id')
    .select((eb) => [
      'b.name as business_name',
      'b.contact_phone',
      'b.timezone',
      'b.slot_minutes',
      'v.status',
      'c.id as client_id',
      'c.name as client_name',
      'c.phone_e164',
      eb
        .exists(
          eb
            .selectFrom('opt_outs as o')
            .select('o.phone_e164')
            .whereRef('o.business_id', '=', 'v.business_id')
            .whereRef('o.phone_e164', '=', 'c.phone_e164'),
        )
        .as('opted_out'),
    ])
    .where('v.id', '=', conversationId)
    .where('v.business_id', '=', businessId)
    .executeTakeFirstOrThrow();
  const [turns, booking] = await Promise.all([
    db
      .selectFrom('messages')
      .select(['direction', 'body'])
      .where('conversation_id', '=', conversationId)
      .where('status', 'not in', ['cancelled', 'failed', 'queued'])
      .orderBy('id', 'desc')
      .limit(HISTORY_LIMIT)
      .execute(),
    db
      .selectFrom('bookings as k')
      .innerJoin('staff as s', 's.id', 'k.staff_id')
      .select(['k.id', 'k.staff_id', 's.name', 'k.slot_start'])
      .where('k.conversation_id', '=', conversationId)
      .where('k.status', 'in', ['pending', 'confirmed'])
      .executeTakeFirst(),
  ]);
  return {
    businessId,
    businessName: head.business_name,
    contactPhone: head.contact_phone,
    timeZone: head.timezone,
    slotMinutes: head.slot_minutes,
    conversationId,
    conversationStatus: head.status,
    clientId: head.client_id,
    clientName: head.client_name,
    clientPhone: head.phone_e164,
    optedOut: Boolean(head.opted_out),
    history: turns
      .reverse()
      .map((turn) => ({ direction: turn.direction === 'in' ? 'in' : 'out', body: turn.body })),
    activeBooking:
      booking === undefined
        ? null
        : {
            id: booking.id,
            staffId: booking.staff_id,
            staffName: booking.name,
            start: booking.slot_start,
          },
  };
}

export type DecisionOutcome = {
  businessId: number;
  conversationId: number;
  inboundIds: readonly number[];
  claimedAt: Date;
  agentResult: Record<string, unknown>;
  reply: { body: string; segments: number } | null;
  conversationStatus: 'waiting' | 'booked' | 'closed' | null;
  optOutPhone: string | null;
};

export async function applyDecision(
  db: Kysely<DB>,
  outcome: DecisionOutcome,
  now: Date,
): Promise<boolean> {
  return db.transaction().execute(async (trx) => {
    const settled = await trx
      .updateTable('messages')
      .set({ status: 'processed', agent_result: JSON.stringify(outcome.agentResult) })
      .where('id', 'in', outcome.inboundIds)
      .where('status', '=', 'processing')
      .where('claimed_at', '=', outcome.claimedAt)
      .executeTakeFirst();
    if (Number(settled.numUpdatedRows) === 0) return false;
    if (outcome.optOutPhone !== null) {
      await applyOptOut(trx, outcome.businessId, outcome.optOutPhone, 'conversation');
    }
    if (outcome.reply !== null) {
      await trx
        .insertInto('messages')
        .values({
          business_id: outcome.businessId,
          conversation_id: outcome.conversationId,
          direction: 'out',
          purpose: 'reply',
          body: outcome.reply.body,
          segments: outcome.reply.segments,
          status: 'queued',
        })
        .execute();
    }
    await trx
      .updateTable('conversations')
      .set({
        last_message_at: now,
        ...(outcome.conversationStatus === null ? {} : { status: outcome.conversationStatus }),
      })
      .where('id', '=', outcome.conversationId)
      .where('business_id', '=', outcome.businessId)
      .where('status', '<>', 'opted_out')
      .execute();
    return true;
  });
}
