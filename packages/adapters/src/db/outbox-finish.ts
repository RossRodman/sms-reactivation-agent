import { sql, type Kysely } from 'kysely';
import type { DB } from './schema';

export async function markSent(
  db: Kysely<DB>,
  id: number,
  twilioSid: string,
  now: Date,
): Promise<void> {
  await db
    .updateTable('messages')
    .set({
      status: sql<string>`case when status = 'sending' then 'sent' else status end`,
      twilio_sid: twilioSid,
      sent_at: now,
    })
    .where('id', '=', id)
    .where('status', 'in', ['sending', 'delivered', 'undelivered', 'failed'])
    .execute();
}

export async function markFailed(
  db: Kysely<DB>,
  id: number,
  errorCode: number | null,
): Promise<void> {
  await db
    .updateTable('messages')
    .set({ status: 'failed', error_code: errorCode })
    .where('id', '=', id)
    .where('status', '=', 'sending')
    .execute();
}

export async function requeue(db: Kysely<DB>, id: number, sendAfter: Date): Promise<void> {
  await db
    .updateTable('messages')
    .set({ status: 'queued', claimed_at: null, send_after: sendAfter })
    .where('id', '=', id)
    .where('status', '=', 'sending')
    .execute();
}

export async function cancelMessage(db: Kysely<DB>, id: number): Promise<void> {
  await db
    .updateTable('messages')
    .set({ status: 'cancelled' })
    .where('id', '=', id)
    .where('status', '=', 'sending')
    .execute();
}

export async function recoverStaleSending(db: Kysely<DB>, olderThan: Date): Promise<number> {
  const result = await db
    .updateTable('messages')
    .set({ status: 'failed' })
    .where('direction', '=', 'out')
    .where('status', '=', 'sending')
    .where('claimed_at', '<', olderThan)
    .executeTakeFirst();
  return Number(result.numUpdatedRows);
}
