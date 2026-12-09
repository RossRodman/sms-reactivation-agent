import type { Kysely } from 'kysely';
import type { DB } from './schema';

export type OptOutVia = 'keyword' | 'twilio' | 'manual' | 'conversation';

const clientsOfPhone = (db: Kysely<DB>, businessId: number, phone: string) =>
  db
    .selectFrom('clients')
    .select('id')
    .where('business_id', '=', businessId)
    .where('phone_e164', '=', phone);

export async function applyOptOut(
  db: Kysely<DB>,
  businessId: number,
  phone: string,
  via: OptOutVia,
): Promise<{ cancelled: number }> {
  const run = async (trx: Kysely<DB>) => {
    await trx
      .insertInto('opt_outs')
      .values({ business_id: businessId, phone_e164: phone, via })
      .onConflict((oc) => oc.columns(['business_id', 'phone_e164']).doNothing())
      .execute();
    await trx
      .updateTable('conversations')
      .set({ status: 'opted_out' })
      .where('business_id', '=', businessId)
      .where('status', '=', 'waiting')
      .where('client_id', 'in', clientsOfPhone(trx, businessId, phone))
      .execute();
    const cancelled = await trx
      .updateTable('messages')
      .set({ status: 'cancelled' })
      .where('business_id', '=', businessId)
      .where('direction', '=', 'out')
      .where('status', '=', 'queued')
      .where(
        'conversation_id',
        'in',
        trx
          .selectFrom('conversations')
          .select('id')
          .where('business_id', '=', businessId)
          .where('client_id', 'in', clientsOfPhone(trx, businessId, phone)),
      )
      .executeTakeFirst();
    return { cancelled: Number(cancelled.numUpdatedRows) };
  };
  return db.isTransaction ? run(db) : db.transaction().execute(run);
}

export async function applyOptIn(db: Kysely<DB>, businessId: number, phone: string): Promise<void> {
  await db
    .deleteFrom('opt_outs')
    .where('business_id', '=', businessId)
    .where('phone_e164', '=', phone)
    .where('via', '<>', 'manual')
    .execute();
}
