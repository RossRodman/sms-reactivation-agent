import type { Kysely } from 'kysely';
import type { DB } from './schema';

export type Db = Kysely<DB>;
