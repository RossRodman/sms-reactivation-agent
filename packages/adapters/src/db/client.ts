import { Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';
import type { DB } from './schema';

function parseInt8(value: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed))
    throw new RangeError(`int8 value ${value} is not a safe integer`);
  return parsed;
}

function createTypes(): pg.CustomTypesConfig {
  const types = new pg.TypeOverrides();
  types.setTypeParser(pg.types.builtins.INT8, parseInt8);
  types.setTypeParser(pg.types.builtins.DATE, (value: string) => value);
  return types;
}

export type CreateDbOptions = { maxConnections: number };

export function createDb(connectionString: string, options: CreateDbOptions): Kysely<DB> {
  const pool = new pg.Pool({
    connectionString,
    max: options.maxConnections,
    types: createTypes(),
  });
  pool.on('error', (error) => {
    console.error('[db] idle connection error', error);
  });
  return new Kysely<DB>({ dialect: new PostgresDialect({ pool }) });
}
