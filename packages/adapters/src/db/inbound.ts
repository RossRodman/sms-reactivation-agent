import type { Kysely } from 'kysely';
import {
  helpReply,
  resolveInbound,
  startReply,
  stopReply,
  type InboundKeyword,
  type KeywordLists,
} from '@desk/core';
import { applyOptIn, applyOptOut } from './opt-out';
import type { DB } from './schema';

export type InboundPayload = {
  messageSid: string;
  from: string;
  to: string;
  body: string;
  optOutType?: string | undefined;
  messagingServiceSid?: string | undefined;
};

export type InboundOutcome =
  | { kind: 'unknown_business' }
  | { kind: 'unknown_sender'; reply: null }
  | { kind: 'keyword'; keyword: InboundKeyword['kind']; reply: string | null }
  | { kind: 'recorded'; reply: null };

const REOPEN_DAYS = 30;
const MS_PER_DAY = 86_400_000;

async function findBusiness(db: Kysely<DB>, payload: InboundPayload) {
  const bySender = await db
    .selectFrom('businesses')
    .select(['id', 'contact_phone'])
    .where('twilio_from_number', '=', payload.to)
    .executeTakeFirst();
  if (bySender !== undefined || payload.messagingServiceSid === undefined) return bySender;
  return db
    .selectFrom('businesses')
    .select(['id', 'contact_phone'])
    .where('twilio_messaging_service_sid', '=', payload.messagingServiceSid)
    .executeTakeFirst();
}

async function pickConversation(trx: Kysely<DB>, businessId: number, clientId: number, now: Date) {
  const waiting = await trx
    .selectFrom('conversations')
    .select(['id', 'status'])
    .where('client_id', '=', clientId)
    .where('business_id', '=', businessId)
    .where('status', '=', 'waiting')
    .executeTakeFirst();
  if (waiting !== undefined) return waiting;
  return trx
    .selectFrom('conversations')
    .select(['id', 'status'])
    .where('client_id', '=', clientId)
    .where('business_id', '=', businessId)
    .where('last_message_at', '>=', new Date(now.getTime() - REOPEN_DAYS * MS_PER_DAY))
    .orderBy('last_message_at', 'desc')
    .executeTakeFirst();
}

async function conversationFor(
  trx: Kysely<DB>,
  businessId: number,
  clientId: number,
  now: Date,
  optedOut: boolean,
): Promise<number> {
  const existing = await pickConversation(trx, businessId, clientId, now);
  if (existing !== undefined) {
    if (existing.status === 'closed' || (existing.status === 'opted_out' && !optedOut)) {
      await trx
        .updateTable('conversations')
        .set({ status: 'waiting' })
        .where('id', '=', existing.id)
        .execute();
    }
    return existing.id;
  }
  const created = await trx
    .insertInto('conversations')
    .values({
      business_id: businessId,
      client_id: clientId,
      status: optedOut ? 'opted_out' : 'waiting',
    })
    .returning('id')
    .executeTakeFirstOrThrow();
  return created.id;
}

function keywordReply(keyword: InboundKeyword, contactPhone: string | null): string | null {
  if (keyword.handledByTwilio) return null;
  if (keyword.kind === 'stop') return stopReply();
  if (keyword.kind === 'start') return startReply();
  return helpReply(contactPhone);
}

function keywordOutcome(keyword: InboundKeyword, contactPhone: string | null): InboundOutcome {
  return { kind: 'keyword', keyword: keyword.kind, reply: keywordReply(keyword, contactPhone) };
}

export async function recordInbound(
  db: Kysely<DB>,
  payload: InboundPayload,
  now: Date,
  lists?: KeywordLists,
): Promise<InboundOutcome> {
  const business = await findBusiness(db, payload);
  if (business === undefined) return { kind: 'unknown_business' };
  const keyword = resolveInbound(payload, lists);
  const client = await db
    .selectFrom('clients')
    .select('id')
    .where('business_id', '=', business.id)
    .where('phone_e164', '=', payload.from)
    .orderBy('archived_at', 'desc')
    .orderBy('id', 'desc')
    .executeTakeFirst();
  return db.transaction().execute(async (trx): Promise<InboundOutcome> => {
    if (keyword?.kind === 'stop') {
      await applyOptOut(
        trx,
        business.id,
        payload.from,
        keyword.handledByTwilio ? 'twilio' : 'keyword',
      );
    } else if (keyword?.kind === 'start') {
      await applyOptIn(trx, business.id, payload.from);
    }
    if (client === undefined) {
      return keyword === null
        ? { kind: 'unknown_sender', reply: null }
        : keywordOutcome(keyword, business.contact_phone);
    }
    const optedOut =
      (await trx
        .selectFrom('opt_outs')
        .select('phone_e164')
        .where('business_id', '=', business.id)
        .where('phone_e164', '=', payload.from)
        .executeTakeFirst()) !== undefined;
    const conversationId = await conversationFor(trx, business.id, client.id, now, optedOut);
    const inserted = await trx
      .insertInto('messages')
      .values({
        business_id: business.id,
        conversation_id: conversationId,
        direction: 'in',
        body: payload.body,
        status: keyword !== null || optedOut ? 'processed' : 'received',
        twilio_sid: payload.messageSid,
      })
      .onConflict((oc) => oc.column('twilio_sid').doNothing())
      .returning('id')
      .executeTakeFirst();
    if (inserted !== undefined) {
      await trx
        .updateTable('conversations')
        .set({ last_message_at: now })
        .where('id', '=', conversationId)
        .execute();
    }
    return keyword === null
      ? { kind: 'recorded', reply: null }
      : keywordOutcome(keyword, business.contact_phone);
  });
}
