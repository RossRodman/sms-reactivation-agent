import type { Kysely } from 'kysely';
import type { DB } from './schema';

export type OutcomeStats = { sent: number; replied: number; booked: number };

export type Period = { from: Date; to: Date };

export async function loadOutcomeStats(
  db: Kysely<DB>,
  businessId: number,
  period: Period,
): Promise<OutcomeStats> {
  const [sent, replied, booked] = await Promise.all([
    db
      .selectFrom('messages')
      .select((eb) => eb.fn.countAll<string>().as('n'))
      .where('business_id', '=', businessId)
      .where('direction', '=', 'out')
      .where('purpose', '=', 'outreach')
      .where('status', 'in', ['sent', 'delivered'])
      .where('sent_at', '>=', period.from)
      .where('sent_at', '<', period.to)
      .executeTakeFirstOrThrow(),
    db
      .selectFrom('conversations as v')
      .select((eb) => eb.fn.countAll<string>().as('n'))
      .where('v.business_id', '=', businessId)
      .where('v.created_at', '>=', period.from)
      .where('v.created_at', '<', period.to)
      .where((eb) =>
        eb.exists(
          eb
            .selectFrom('messages as m')
            .select('m.id')
            .whereRef('m.conversation_id', '=', 'v.id')
            .where('m.direction', '=', 'in'),
        ),
      )
      .executeTakeFirstOrThrow(),
    db
      .selectFrom('bookings')
      .select((eb) => eb.fn.countAll<string>().as('n'))
      .where('business_id', '=', businessId)
      .where('status', '=', 'confirmed')
      .where('created_at', '>=', period.from)
      .where('created_at', '<', period.to)
      .executeTakeFirstOrThrow(),
  ]);
  return { sent: Number(sent.n), replied: Number(replied.n), booked: Number(booked.n) };
}
