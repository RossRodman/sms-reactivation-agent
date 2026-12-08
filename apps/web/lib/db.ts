import 'server-only';
import type { Kysely } from 'kysely';
import { createAuthAdmin, createDb, type AuthAdmin, type DB } from '@desk/adapters';
import { serverEnv } from './env';

const globals = globalThis as { deskDb?: Kysely<DB>; deskAuthAdmin?: AuthAdmin };

export function db(): Kysely<DB> {
  globals.deskDb ??= createDb(serverEnv().DATABASE_URL, { maxConnections: 5 });
  return globals.deskDb;
}

export function authAdmin(): AuthAdmin {
  const env = serverEnv();
  globals.deskAuthAdmin ??= createAuthAdmin(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY);
  return globals.deskAuthAdmin;
}
