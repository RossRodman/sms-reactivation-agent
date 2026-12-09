import { sql, type Kysely } from 'kysely';
import type { DB } from './schema';

export type ClaimedConversation = {
  businessId: number;
  conversationId: number;
  clientId: number;
  messageIds: number[];
  attempts: number;
  claimedAt: Date;
};

export const MAX_INBOX_ATTEMPTS = 3;

export async function claimInbox(
  db: Kysely<DB>,
  now: Date,
  limit: number,
): Promise<ClaimedConversation[]> {
  return db.transaction().execute(async (trx) => {
    const conversations = await trx
      .selectFrom('conversations as v')
      .select(['v.id', 'v.business_id', 'v.client_id'])
      .where((eb) =>
        eb.exists(
          eb
            .selectFrom('messages as m')
            .select('m.id')
            .whereRef('m.conversation_id', '=', 'v.id')
            .where('m.direction', '=', 'in')
            .where('m.status', '=', 'received')
            .where((inner) =>
              inner.or([inner('m.send_after', 'is', null), inner('m.send_after', '<=', now)]),
            ),
        ),
      )
      .where((eb) =>
        eb.not(
          eb.exists(
            eb
              .selectFrom('messages as p')
              .select('p.id')
              .whereRef('p.conversation_id', '=', 'v.id')
              .where('p.direction', '=', 'in')
              .where('p.status', '=', 'processing'),
          ),
        ),
      )
      .orderBy('v.id')
      .limit(limit)
      .forUpdate('v')
      .skipLocked()
      .execute();
    const claimed: ClaimedConversation[] = [];
    for (const conversation of conversations) {
      const messages = await trx
        .updateTable('messages')
        .set({ status: 'processing', claimed_at: now, attempts: sql`attempts + 1` })
        .where('conversation_id', '=', conversation.id)
        .where('direction', '=', 'in')
        .where('status', '=', 'received')
        .returning(['id', 'attempts'])
        .execute();
      claimed.push({
        businessId: conversation.business_id,
        conversationId: conversation.id,
        clientId: conversation.client_id,
        messageIds: messages.map((message) => message.id),
        attempts: Math.max(...messages.map((message) => message.attempts)),
        claimedAt: now,
      });
    }
    return claimed;
  });
}

export async function retryInbox(
  db: Kysely<DB>,
  messageIds: readonly number[],
  attempts: number,
  retryAt: Date,
): Promise<void> {
  if (messageIds.length === 0) return;
  await db
    .updateTable('messages')
    .set(
      attempts >= MAX_INBOX_ATTEMPTS
        ? { status: 'failed' }
        : { status: 'received', claimed_at: null, send_after: retryAt },
    )
    .where('id', 'in', messageIds)
    .where('status', '=', 'processing')
    .execute();
}

export async function recoverStaleInbox(db: Kysely<DB>, olderThan: Date): Promise<number> {
  const stale = await db
    .updateTable('messages')
    .set({ status: 'received', claimed_at: null })
    .where('direction', '=', 'in')
    .where('status', '=', 'processing')
    .where('claimed_at', '<', olderThan)
    .where('attempts', '<', MAX_INBOX_ATTEMPTS)
    .executeTakeFirst();
  const dead = await db
    .updateTable('messages')
    .set({ status: 'failed' })
    .where('direction', '=', 'in')
    .where('status', '=', 'processing')
    .where('claimed_at', '<', olderThan)
    .executeTakeFirst();
  return Number(stale.numUpdatedRows) + Number(dead.numUpdatedRows);
}
