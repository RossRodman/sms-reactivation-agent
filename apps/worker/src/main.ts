import { EnvError, parseEnv, workerEnvSchema } from '@desk/core';

try {
  parseEnv(workerEnvSchema, process.env);
} catch (error) {
  if (!(error instanceof EnvError)) throw error;
  console.error(`[worker] ${error.message}`);
  process.exit(1);
}

const TICK_MS = 60_000;

function tick(): void {
  console.log(`[worker] tick ${new Date().toISOString()}`);
}

tick();
const timer = setInterval(tick, TICK_MS);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    clearInterval(timer);
    process.exit(0);
  });
}
