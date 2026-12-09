import { createClaude, createDb, createGoogleCalendar, createTwilioSender } from '@desk/adapters';
import { EnvError, parseEnv, workerEnvSchema, type WorkerEnv } from '@desk/core';
import type { Deps } from './deps';
import { runCampaigns } from './jobs/campaign';
import { runInbox } from './jobs/inbox';
import { runOutbox } from './jobs/outbox';
import { runRecovery } from './jobs/recovery';
import { startLoop } from './loop';

function loadEnv(): WorkerEnv {
  try {
    return parseEnv(workerEnvSchema, process.env);
  } catch (error) {
    if (!(error instanceof EnvError)) throw error;
    console.error(`[worker] ${error.message}`);
    process.exit(1);
  }
}

const env = loadEnv();
const deps: Deps = {
  db: createDb(env.DATABASE_URL, { maxConnections: 8 }),
  claude: createClaude(env.ANTHROPIC_API_KEY),
  sender: createTwilioSender(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN),
  calendar: createGoogleCalendar({
    email: env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    privateKey: env.GOOGLE_PRIVATE_KEY,
  }),
  publicBaseUrl: env.PUBLIC_BASE_URL,
};

const loop = startLoop([
  { name: 'campaign', everyMs: 60_000, run: () => runCampaigns(deps) },
  { name: 'outbox', everyMs: 5_000, run: () => runOutbox(deps) },
  { name: 'inbox', everyMs: 3_000, run: () => runInbox(deps) },
  { name: 'recovery', everyMs: 60_000, run: () => runRecovery(deps) },
]);

console.log('[worker] started');

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    void loop.stop().then(() => process.exit(0));
  });
}
