import { sql } from 'kysely';
import type { Kysely } from 'kysely';
import type { Viewer } from '@desk/core';
import type { DB } from './schema';

export async function loadViewer(db: Kysely<DB>, userId: string): Promise<Viewer> {
  const [operator, memberships] = await Promise.all([
    db.selectFrom('operators').select('user_id').where('user_id', '=', userId).executeTakeFirst(),
    db
      .selectFrom('business_members')
      .select(['business_id', 'role'])
      .where('user_id', '=', userId)
      .orderBy('created_at')
      .execute(),
  ]);
  return {
    userId,
    isOperator: operator !== undefined,
    memberships: memberships.map((row) => ({ businessId: row.business_id, role: 'owner' })),
  };
}

export async function findUserIdByEmail(db: Kysely<DB>, email: string): Promise<string | null> {
  const result = await sql<{ id: string }>`
    select id from auth.users where lower(email) = lower(${email}) limit 1
  `.execute(db);
  return result.rows[0]?.id ?? null;
}

export async function grantOperator(db: Kysely<DB>, userId: string): Promise<void> {
  await db
    .insertInto('operators')
    .values({ user_id: userId })
    .onConflict((conflict) => conflict.column('user_id').doNothing())
    .execute();
}

export async function addOwner(db: Kysely<DB>, businessId: number, userId: string): Promise<void> {
  await db
    .insertInto('business_members')
    .values({ business_id: businessId, user_id: userId, role: 'owner' })
    .onConflict((conflict) => conflict.columns(['business_id', 'user_id']).doNothing())
    .execute();
}

export type OwnerRow = { userId: string; email: string; addedAt: Date };

export async function listOwners(db: Kysely<DB>, businessId: number): Promise<OwnerRow[]> {
  const result = await sql<{ user_id: string; email: string | null; created_at: Date }>`
    select m.user_id, u.email, m.created_at
    from public.business_members m
    join auth.users u on u.id = m.user_id
    where m.business_id = ${businessId}
    order by m.created_at
  `.execute(db);
  return result.rows.map((row) => ({
    userId: row.user_id,
    email: row.email ?? '',
    addedAt: row.created_at,
  }));
}
