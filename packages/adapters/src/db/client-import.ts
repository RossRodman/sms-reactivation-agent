import { sql } from 'kysely';
import type { Kysely, SqlBool } from 'kysely';
import type { ClientRecord, PreparedClientImport } from '@desk/core';
import type { DB } from './schema';

export type ClientImportResult = {
  syncRunId: number;
  accepted: number;
  rejected: number;
  archived: number;
};

const BATCH_SIZE = 500;

export class ArchiveCountChangedError extends Error {
  override readonly name = 'ArchiveCountChangedError';

  constructor(
    readonly expected: number,
    readonly actual: number,
  ) {
    super(
      `Expected to archive ${String(expected)} clients, the data now archives ${String(actual)}`,
    );
  }
}

export async function listActiveExternalIds(
  db: Kysely<DB>,
  businessId: number,
  source: string,
): Promise<string[]> {
  const rows = await db
    .selectFrom('clients')
    .select('external_id')
    .where('business_id', '=', businessId)
    .where('source', '=', source)
    .where('archived_at', 'is', null)
    .execute();
  return rows.map((row) => row.external_id);
}

function toRow(businessId: number, source: string, client: ClientRecord) {
  return {
    business_id: businessId,
    source,
    external_id: client.externalId,
    name: client.name,
    phone_e164: client.phoneE164,
    last_visit_at: client.lastVisitAt,
    last_service: client.lastService,
    last_staff: client.lastStaff,
    next_appointment_at: client.nextAppointmentAt,
    sms_consent: client.smsConsent,
  };
}

async function applyImport(
  db: Kysely<DB>,
  businessId: number,
  source: string,
  clients: readonly ClientRecord[],
  expectedArchived: number,
): Promise<number> {
  const externalIds = clients.map((client) => client.externalId);
  const inFile = sql<SqlBool>`external_id = any(${externalIds}::text[])`;
  return db.transaction().execute(async (trx) => {
    const activeOfSource = trx
      .updateTable('clients')
      .set({ archived_at: new Date() })
      .where('business_id', '=', businessId)
      .where('source', '=', source)
      .where('archived_at', 'is', null);
    const archivedResult = await activeOfSource
      .where(sql<SqlBool>`not ${inFile}`)
      .executeTakeFirst();
    const archived = Number(archivedResult.numUpdatedRows);
    if (archived !== expectedArchived)
      throw new ArchiveCountChangedError(expectedArchived, archived);
    await activeOfSource.where(inFile).execute();
    for (let start = 0; start < clients.length; start += BATCH_SIZE) {
      const batch = clients
        .slice(start, start + BATCH_SIZE)
        .map((c) => toRow(businessId, source, c));
      await trx
        .insertInto('clients')
        .values(batch)
        .onConflict((conflict) =>
          conflict.columns(['business_id', 'source', 'external_id']).doUpdateSet((eb) => ({
            name: eb.ref('excluded.name'),
            phone_e164: eb.ref('excluded.phone_e164'),
            last_visit_at: eb.ref('excluded.last_visit_at'),
            last_service: eb.ref('excluded.last_service'),
            last_staff: eb.ref('excluded.last_staff'),
            next_appointment_at: eb.ref('excluded.next_appointment_at'),
            sms_consent: eb.ref('excluded.sms_consent'),
            synced_at: new Date(),
            archived_at: null,
          })),
        )
        .execute();
    }
    return archived;
  });
}

export async function importClients(
  db: Kysely<DB>,
  input: {
    businessId: number;
    source: string;
    prepared: PreparedClientImport;
    expectedArchived: number;
  },
): Promise<ClientImportResult> {
  const { businessId, source, prepared, expectedArchived } = input;
  const run = await db
    .insertInto('sync_runs')
    .values({ business_id: businessId, source })
    .returning('id')
    .executeTakeFirstOrThrow();
  const finish = (status: 'succeeded' | 'failed', errors: unknown[], archived = 0) =>
    db
      .updateTable('sync_runs')
      .set({
        status,
        accepted: status === 'succeeded' ? prepared.clients.length : 0,
        rejected: prepared.rejected.length,
        archived,
        errors: JSON.stringify(errors),
        finished_at: sql`now()`,
      })
      .where('id', '=', run.id)
      .execute();
  try {
    if (prepared.clients.length === 0) throw new Error('No valid client rows to import');
    const archived = await applyImport(db, businessId, source, prepared.clients, expectedArchived);
    await finish('succeeded', prepared.rejected, archived);
    return {
      syncRunId: run.id,
      accepted: prepared.clients.length,
      rejected: prepared.rejected.length,
      archived,
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    await finish('failed', [...prepared.rejected, { reason }]);
    throw error;
  }
}
