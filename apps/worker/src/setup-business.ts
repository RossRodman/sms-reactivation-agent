import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { EnvError, businessSetupSchema, parseEnv, setupEnvSchema } from '@desk/core';
import { applyBusinessSetup, createDb } from '@desk/adapters';

const fileArg = process.argv[2];
if (fileArg === undefined) {
  console.error('Usage: yarn setup:business <path-to-business.json>');
  process.exit(1);
}

let databaseUrl: string;
try {
  databaseUrl = parseEnv(setupEnvSchema, process.env).DATABASE_URL;
} catch (error) {
  if (!(error instanceof EnvError)) throw error;
  console.error(`[setup] ${error.message}`);
  process.exit(1);
}

const filePath = resolve(process.env.PROJECT_CWD ?? process.cwd(), fileArg);
const parsed = businessSetupSchema.safeParse(JSON.parse(await readFile(filePath, 'utf8')));
if (!parsed.success) {
  const problems = parsed.error.issues.map(
    (issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`,
  );
  console.error(`[setup] Invalid ${filePath}:\n${problems.join('\n')}`);
  process.exit(1);
}

const db = createDb(databaseUrl, { maxConnections: 1 });
try {
  const applied = await applyBusinessSetup(db, parsed.data);
  console.log(
    `[setup] Business ${String(applied.businessId)} saved with ${String(applied.staffIds.length)} active staff`,
  );
} finally {
  await db.destroy();
}
