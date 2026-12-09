import { randomInt, randomUUID } from 'node:crypto';
import { sql, type Kysely } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { claimOutbox } from './outbox';
import { createCampaignRun } from './campaign-run';
import { createDb } from './client';
import { findBusinessBySlug, type Business } from './businesses';
import { recordInbound } from './inbound';
import type { DB } from './schema';

const databaseUrl = process.env['DATABASE_URL'];
if (databaseUrl === undefined) throw new Error('DATABASE_URL is required for integration tests');

const db: Kysely<DB> = createDb(databaseUrl, { maxConnections: 6 });
const slug = `it-${randomUUID().slice(0, 8)}`;
const sender = `+1555${String(randomInt(1_000_000, 9_999_999))}`;
const phones = Array.from(
  { length: 6 },
  (_, i) => `+1666${String(randomInt(100_000, 999_999))}${String(i)}`,
);
let business: Business;
let clientIds: number[] = [];

async function cleanup(): Promise<void> {
  const found = await db
    .selectFrom('businesses')
    .select('id')
    .where('slug', '=', slug)
    .executeTakeFirst();
  if (found === undefined) return;
  const id = found.id;
  await db.deleteFrom('bookings').where('business_id', '=', id).execute();
  await db.deleteFrom('messages').where('business_id', '=', id).execute();
  await db.deleteFrom('conversations').where('business_id', '=', id).execute();
  await db.deleteFrom('campaign_runs').where('business_id', '=', id).execute();
  await db.deleteFrom('opt_outs').where('business_id', '=', id).execute();
  await db.deleteFrom('sync_runs').where('business_id', '=', id).execute();
  await db.deleteFrom('clients').where('business_id', '=', id).execute();
  await db.deleteFrom('businesses').where('id', '=', id).execute();
}

beforeAll(async () => {
  await cleanup();
  await db
    .insertInto('businesses')
    .values({
      slug,
      name: 'Integration Test',
      timezone: 'UTC',
      twilio_from_number: sender,
      auto_send: true,
      message_template: 'Hi, we miss you.',
      send_from: '00:00',
      send_until: '23:59',
      hourly_limit: 3,
      daily_limit: 10,
    })
    .execute();
  business = (await findBusinessBySlug(db, slug)) as Business;
  await db
    .insertInto('sync_runs')
    .values({
      business_id: business.id,
      source: 'csv',
      status: 'succeeded',
      finished_at: sql`now()`,
    })
    .execute();
  const rows = await db
    .insertInto('clients')
    .values(
      phones.map((phone, index) => ({
        business_id: business.id,
        source: 'csv',
        external_id: `ext-${String(index)}`,
        name: `Client ${String(index)}`,
        phone_e164: phone,
        last_visit_at: new Date('2026-01-01T00:00:00Z'),
      })),
    )
    .returning('id')
    .execute();
  clientIds = rows.map((row) => row.id);
});

afterAll(async () => {
  await cleanup();
  await db.destroy();
});

describe('sms runtime on the real database', () => {
  const drafts = () =>
    clientIds.map((clientId) => ({ clientId, text: 'Hi\nReply STOP to opt out', segments: 1 }));

  it('creates a campaign run once per day', async () => {
    const first = await createCampaignRun(db, business, '2026-12-08', 6, drafts());
    const second = await createCampaignRun(db, business, '2026-12-08', 6, drafts());
    expect(first).toMatchObject({ created: true, queued: 6 });
    expect(second).toEqual({ created: false, reason: 'already_ran' });
    const queued = await db
      .selectFrom('messages')
      .select('id')
      .where('business_id', '=', business.id)
      .where('status', '=', 'queued')
      .execute();
    expect(queued).toHaveLength(6);
  });

  it('claims concurrently without overlap and within the hourly limit', async () => {
    const now = new Date();
    const [a, b] = await Promise.all([
      claimOutbox(db, business.id, now, 5),
      claimOutbox(db, business.id, now, 5),
    ]);
    const ids = [...a.claimed, ...b.claimed].map((message) => message.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeLessThanOrEqual(3);
    expect(ids.length).toBeGreaterThan(0);
  });

  it('stores a duplicated webhook once and lets STOP cancel queued messages', async () => {
    const payload = {
      messageSid: `SM${randomUUID().replaceAll('-', '')}`,
      from: phones[5] as string,
      to: sender,
      body: 'hello',
    };
    await recordInbound(db, payload, new Date());
    await recordInbound(db, payload, new Date());
    const stored = await db
      .selectFrom('messages')
      .select('id')
      .where('twilio_sid', '=', payload.messageSid)
      .execute();
    expect(stored).toHaveLength(1);

    const stop = await recordInbound(
      db,
      {
        ...payload,
        messageSid: `SM${randomUUID().replaceAll('-', '')}`,
        from: phones[4] as string,
        body: 'Stop',
      },
      new Date(),
    );
    expect(stop).toMatchObject({ kind: 'keyword', keyword: 'stop' });
    const optOut = await db
      .selectFrom('opt_outs')
      .select('via')
      .where('business_id', '=', business.id)
      .where('phone_e164', '=', phones[4] as string)
      .executeTakeFirst();
    expect(optOut?.via).toBe('keyword');
    const cancelled = await db
      .selectFrom('messages as m')
      .innerJoin('conversations as v', 'v.id', 'm.conversation_id')
      .select('m.status')
      .where('v.client_id', '=', clientIds[4] as number)
      .where('m.direction', '=', 'out')
      .execute();
    expect(cancelled.every((row) => row.status === 'cancelled' || row.status === 'sending')).toBe(
      true,
    );
  });
});
