import { recoverStaleInbox, recoverStaleSending } from '@desk/adapters';
import type { Deps } from '../deps';

const STALE_SENDING_MS = 10 * 60_000;
const STALE_INBOX_MS = 5 * 60_000;

export async function runRecovery(deps: Deps): Promise<void> {
  const now = Date.now();
  const failed = await recoverStaleSending(deps.db, new Date(now - STALE_SENDING_MS));
  const reset = await recoverStaleInbox(deps.db, new Date(now - STALE_INBOX_MS));
  if (failed + reset > 0) {
    console.warn(
      `[recovery] stale sending failed: ${String(failed)}, inbox reset: ${String(reset)}`,
    );
  }
}
