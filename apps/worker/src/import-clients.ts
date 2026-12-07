import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { EnvError, parseEnv, prepareClientImport, setupEnvSchema } from '@desk/core';
import { createDb, findBusinessBySlug, importClients, parseCsv } from '@desk/adapters';

const SOURCE = 'csv';

const [slug, fileArg] = process.argv.slice(2);
if (slug === undefined || fileArg === undefined) {
  console.error('Usage: yarn import:clients <business-slug> <path-to-clients.csv>');
  process.exit(1);
}

let databaseUrl: string;
try {
  databaseUrl = parseEnv(setupEnvSchema, process.env).DATABASE_URL;
} catch (error) {
  if (!(error instanceof EnvError)) throw error;
  console.error(`[import] ${error.message}`);
  process.exit(1);
}

const filePath = resolve(process.env.PROJECT_CWD ?? process.cwd(), fileArg);
const rows = parseCsv(await readFile(filePath, 'utf8'));

const db = createDb(databaseUrl, { maxConnections: 1 });
try {
  const business = await findBusinessBySlug(db, slug);
  if (business === undefined) {
    console.error(`[import] No business with slug "${slug}". Run yarn setup:business first.`);
    process.exitCode = 1;
  } else {
    const prepared = prepareClientImport(rows, { timeZone: business.timezone });
    const result = await importClients(db, { businessId: business.id, source: SOURCE, prepared });
    console.log(
      `[import] Sync run ${String(result.syncRunId)}: ${String(result.accepted)} accepted, ` +
        `${String(result.rejected)} rejected, ${String(result.archived)} archived`,
    );
    for (const rejected of prepared.rejected) {
      console.log(
        `  row ${String(rejected.row)} (${rejected.externalId ?? '?'}): ${rejected.reason}`,
      );
    }
  }
} finally {
  await db.destroy();
}
