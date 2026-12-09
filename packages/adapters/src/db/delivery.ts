import type { Kysely } from 'kysely';
import { applyOptOut } from './opt-out';
import type { DB } from './schema';

export type DeliveryUpdate = {
  messageId: number | null;
  messageSid: string;
  status: string;
  errorCode?: number | undefined;
};

const OPTED_OUT_AT_TWILIO = 21610;
const FINAL_STATUSES = ['delivered', 'undelivered', 'failed'] as const;

export async function applyDeliveryStatus(
  db: Kysely<DB>,
  update: DeliveryUpdate,
  now: Date,
): Promise<'updated' | 'ignored'> {
  const target = FINAL_STATUSES.find((status) => status === update.status);
  if (target === undefined) return 'ignored';
  return db.transaction().execute(async (trx) => {
    const row = await trx
      .updateTable('messages')
      .set({
        status: target,
        twilio_sid: update.messageSid,
        error_code: update.errorCode ?? null,
        ...(target === 'delivered' ? { delivered_at: now } : {}),
      })
      .where((eb) =>
        update.messageId === null
          ? eb('twilio_sid', '=', update.messageSid)
          : eb.and([
              eb('id', '=', update.messageId),
              eb.or([eb('twilio_sid', 'is', null), eb('twilio_sid', '=', update.messageSid)]),
            ]),
      )
      .where('direction', '=', 'out')
      .where('status', 'in', ['sending', 'sent'])
      .returning(['business_id', 'conversation_id'])
      .executeTakeFirst();
    if (row === undefined) return 'ignored';
    if (update.errorCode === OPTED_OUT_AT_TWILIO) {
      const client = await trx
        .selectFrom('conversations as v')
        .innerJoin('clients as c', 'c.id', 'v.client_id')
        .select('c.phone_e164')
        .where('v.id', '=', row.conversation_id)
        .executeTakeFirstOrThrow();
      await applyOptOut(trx, row.business_id, client.phone_e164, 'twilio');
    }
    return 'updated';
  });
}
