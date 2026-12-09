import { sql, type Kysely } from 'kysely';
import { outreachGate, startOfLocalDay, type OutreachGateReason } from '@desk/core';
import { loadCampaignState } from './campaign-settings';
import type { DB } from './schema';

export type Sender = { from: string } | { messagingServiceSid: string };

export type ClaimedMessage = {
  id: number;
  businessId: number;
  conversationId: number;
  purpose: 'outreach' | 'reply';
  body: string;
  attempts: number;
  toPhone: string;
  sender: Sender;
};

export type ClaimResult = { claimed: ClaimedMessage[]; paused: OutreachGateReason | null };

const COUNTED = ['sending', 'sent', 'delivered', 'undelivered'] as const;
const HOUR_MS = 3_600_000;

export async function listBusinessesWithQueued(db: Kysely<DB>, now: Date): Promise<number[]> {
  const rows = await db
    .selectFrom('messages')
    .select('business_id')
    .distinct()
    .where('direction', '=', 'out')
    .where('status', '=', 'queued')
    .where((eb) => eb.or([eb('send_after', 'is', null), eb('send_after', '<=', now)]))
    .execute();
  return rows.map((row) => row.business_id);
}

async function countOutreach(trx: Kysely<DB>, businessId: number, since: Date): Promise<number> {
  const row = await trx
    .selectFrom('messages')
    .select((eb) => eb.fn.countAll<string>().as('n'))
    .where('business_id', '=', businessId)
    .where('direction', '=', 'out')
    .where('purpose', '=', 'outreach')
    .where('status', 'in', COUNTED)
    .where('claimed_at', '>=', since)
    .executeTakeFirstOrThrow();
  return Number(row.n);
}

async function queuedRows(
  trx: Kysely<DB>,
  businessId: number,
  purpose: 'outreach' | 'reply',
  now: Date,
  limit: number,
) {
  return trx
    .selectFrom('messages as m')
    .innerJoin('conversations as v', 'v.id', 'm.conversation_id')
    .innerJoin('clients as c', 'c.id', 'v.client_id')
    .select(['m.id', 'm.conversation_id', 'm.body', 'm.attempts', 'm.purpose', 'c.phone_e164'])
    .where('m.business_id', '=', businessId)
    .where('m.direction', '=', 'out')
    .where('m.status', '=', 'queued')
    .where('m.purpose', '=', purpose)
    .where((eb) => eb.or([eb('m.send_after', 'is', null), eb('m.send_after', '<=', now)]))
    .orderBy('m.id')
    .limit(limit)
    .forUpdate('m')
    .skipLocked()
    .execute();
}

export async function claimOutbox(
  db: Kysely<DB>,
  businessId: number,
  now: Date,
  batch: number,
): Promise<ClaimResult> {
  return db.transaction().execute(async (trx) => {
    const business = await trx
      .selectFrom('businesses')
      .selectAll()
      .where('id', '=', businessId)
      .forUpdate()
      .executeTakeFirstOrThrow();
    const sender: Sender | null =
      business.twilio_messaging_service_sid !== null
        ? { messagingServiceSid: business.twilio_messaging_service_sid }
        : business.twilio_from_number !== null
          ? { from: business.twilio_from_number }
          : null;
    if (sender === null) return { claimed: [], paused: 'no_sender' };
    const state = await loadCampaignState(trx, businessId);
    const gate = outreachGate({
      now,
      timeZone: business.timezone,
      sendFrom: business.send_from.slice(0, 5),
      sendUntil: business.send_until.slice(0, 5),
      autoSend: business.auto_send,
      hasSender: true,
      lastSuccessfulSyncAt: state.lastSuccessfulSyncAt,
      maxDataAgeDays: business.max_data_age_days,
      sentLastHour: await countOutreach(trx, businessId, new Date(now.getTime() - HOUR_MS)),
      sentToday: await countOutreach(trx, businessId, startOfLocalDay(now, business.timezone)),
      hourlyLimit: business.hourly_limit,
      dailyLimit: business.daily_limit,
    });
    const replies = await queuedRows(trx, businessId, 'reply', now, batch);
    const outreach = gate.ok
      ? await queuedRows(trx, businessId, 'outreach', now, Math.min(batch, gate.budget))
      : [];
    const rows = [...replies, ...outreach];
    if (rows.length > 0) {
      await trx
        .updateTable('messages')
        .set({ status: 'sending', claimed_at: now, attempts: sql`attempts + 1` })
        .where(
          'id',
          'in',
          rows.map((row) => row.id),
        )
        .execute();
    }
    return {
      claimed: rows.map((row) => ({
        id: row.id,
        businessId,
        conversationId: row.conversation_id,
        purpose: row.purpose === 'reply' ? 'reply' : 'outreach',
        body: row.body,
        attempts: row.attempts + 1,
        toPhone: row.phone_e164,
        sender,
      })),
      paused: gate.ok ? null : gate.reason,
    };
  });
}
