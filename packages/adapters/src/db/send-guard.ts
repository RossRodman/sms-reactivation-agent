import type { Kysely } from 'kysely';
import type { ClaimedMessage } from './outbox';
import type { DB } from './schema';

export type GuardVerdict = 'send' | 'cancel';

export async function guardBeforeSend(
  db: Kysely<DB>,
  message: ClaimedMessage,
): Promise<GuardVerdict> {
  const row = await db
    .selectFrom('businesses as b')
    .select((eb) => [
      'b.auto_send',
      eb
        .exists(
          eb
            .selectFrom('opt_outs as o')
            .select('o.phone_e164')
            .where('o.business_id', '=', message.businessId)
            .where('o.phone_e164', '=', message.toPhone),
        )
        .as('opted_out'),
    ])
    .where('b.id', '=', message.businessId)
    .executeTakeFirst();
  if (row === undefined || Boolean(row.opted_out)) return 'cancel';
  if (message.purpose === 'outreach' && !row.auto_send) return 'cancel';
  return 'send';
}
