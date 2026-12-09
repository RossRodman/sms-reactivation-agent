import type { Kysely } from 'kysely';
import type { DB } from './schema';

export type ConversationRow = {
  id: number;
  clientName: string;
  clientPhone: string;
  status: string;
  lastMessageAt: Date;
  lastBody: string | null;
  lastDirection: 'in' | 'out' | null;
};

export type ConversationPage = { rows: ConversationRow[]; hasMore: boolean };

export async function listConversations(
  db: Kysely<DB>,
  businessId: number,
  page: { limit: number; offset: number },
): Promise<ConversationPage> {
  const rows = await db
    .selectFrom('conversations as v')
    .innerJoin('clients as c', 'c.id', 'v.client_id')
    .select((eb) => [
      'v.id',
      'v.status',
      'v.last_message_at',
      'c.name',
      'c.phone_e164',
      eb
        .selectFrom('messages as m')
        .select('m.body')
        .whereRef('m.conversation_id', '=', 'v.id')
        .where('m.status', '<>', 'cancelled')
        .orderBy('m.id', 'desc')
        .limit(1)
        .as('last_body'),
      eb
        .selectFrom('messages as m')
        .select('m.direction')
        .whereRef('m.conversation_id', '=', 'v.id')
        .where('m.status', '<>', 'cancelled')
        .orderBy('m.id', 'desc')
        .limit(1)
        .as('last_direction'),
    ])
    .where('v.business_id', '=', businessId)
    .orderBy('v.last_message_at', 'desc')
    .orderBy('v.id', 'desc')
    .limit(page.limit + 1)
    .offset(page.offset)
    .execute();
  return {
    hasMore: rows.length > page.limit,
    rows: rows.slice(0, page.limit).map((row) => ({
      id: row.id,
      clientName: row.name,
      clientPhone: row.phone_e164,
      status: row.status,
      lastMessageAt: row.last_message_at,
      lastBody: row.last_body,
      lastDirection:
        row.last_direction === 'in' ? 'in' : row.last_direction === 'out' ? 'out' : null,
    })),
  };
}

export type ThreadMessage = {
  id: number;
  direction: 'in' | 'out';
  body: string;
  status: string;
  createdAt: Date;
  errorCode: number | null;
};

export type Thread = {
  id: number;
  status: string;
  clientName: string;
  clientPhone: string;
  messages: ThreadMessage[];
  booking: { staffName: string; start: Date; status: string } | null;
};

export async function loadThread(
  db: Kysely<DB>,
  businessId: number,
  conversationId: number,
): Promise<Thread | undefined> {
  const head = await db
    .selectFrom('conversations as v')
    .innerJoin('clients as c', 'c.id', 'v.client_id')
    .select(['v.id', 'v.status', 'c.name', 'c.phone_e164'])
    .where('v.id', '=', conversationId)
    .where('v.business_id', '=', businessId)
    .executeTakeFirst();
  if (head === undefined) return undefined;
  const [messages, booking] = await Promise.all([
    db
      .selectFrom('messages')
      .select(['id', 'direction', 'body', 'status', 'created_at', 'error_code'])
      .where('conversation_id', '=', conversationId)
      .where('business_id', '=', businessId)
      .orderBy('id')
      .execute(),
    db
      .selectFrom('bookings as k')
      .innerJoin('staff as s', 's.id', 'k.staff_id')
      .select(['s.name', 'k.slot_start', 'k.status'])
      .where('k.conversation_id', '=', conversationId)
      .where('k.business_id', '=', businessId)
      .where('k.status', 'in', ['pending', 'confirmed'])
      .executeTakeFirst(),
  ]);
  return {
    id: head.id,
    status: head.status,
    clientName: head.name,
    clientPhone: head.phone_e164,
    messages: messages.map((message) => ({
      id: message.id,
      direction: message.direction === 'in' ? 'in' : 'out',
      body: message.body,
      status: message.status,
      createdAt: message.created_at,
      errorCode: message.error_code,
    })),
    booking:
      booking === undefined
        ? null
        : { staffName: booking.name, start: booking.slot_start, status: booking.status },
  };
}
