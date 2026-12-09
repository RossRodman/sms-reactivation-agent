import { sql, type Kysely } from 'kysely';
import type { DB } from './schema';

export async function withAdvisoryLock(
  db: Kysely<DB>,
  namespace: number,
  key: number,
  work: () => Promise<void>,
): Promise<boolean> {
  return db.connection().execute(async (connection) => {
    const lock = await sql<{ locked: boolean }>`
      select pg_try_advisory_lock(${namespace}::int, ${key}::int) as locked
    `.execute(connection);
    if (lock.rows[0]?.locked !== true) return false;
    try {
      await work();
      return true;
    } finally {
      await sql`select pg_advisory_unlock(${namespace}::int, ${key}::int)`.execute(connection);
    }
  });
}
