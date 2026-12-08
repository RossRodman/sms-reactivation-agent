import type { Kysely } from 'kysely';
import type { DB } from './schema';

export type SyncRunRow = {
  id: number;
  source: string;
  status: 'running' | 'succeeded' | 'failed';
  accepted: number;
  rejected: number;
  archived: number;
  startedAt: Date;
  finishedAt: Date | null;
};

const toStatus = (value: string): SyncRunRow['status'] =>
  value === 'running' || value === 'succeeded' ? value : 'failed';

export async function listSyncRuns(
  db: Kysely<DB>,
  businessId: number,
  limit: number,
): Promise<SyncRunRow[]> {
  const rows = await db
    .selectFrom('sync_runs')
    .select([
      'id',
      'source',
      'status',
      'accepted',
      'rejected',
      'archived',
      'started_at',
      'finished_at',
    ])
    .where('business_id', '=', businessId)
    .orderBy('started_at', 'desc')
    .limit(limit)
    .execute();
  return rows.map((row) => ({
    id: row.id,
    source: row.source,
    status: toStatus(row.status),
    accepted: row.accepted,
    rejected: row.rejected,
    archived: row.archived,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
  }));
}
