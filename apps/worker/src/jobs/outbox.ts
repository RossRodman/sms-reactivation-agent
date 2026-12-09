import { errorMessage } from '@desk/core';
import {
  SendError,
  applyOptOut,
  cancelMessage,
  claimOutbox,
  guardBeforeSend,
  listBusinessesWithQueued,
  markFailed,
  markSent,
  requeue,
  type ClaimedMessage,
} from '@desk/adapters';
import type { Deps } from '../deps';

const BATCH = 20;
const MAX_SEND_ATTEMPTS = 3;
const BACKOFF_MS = 30_000;
const OPTED_OUT_AT_TWILIO = 21610;

async function deliver(deps: Deps, message: ClaimedMessage): Promise<void> {
  if ((await guardBeforeSend(deps.db, message)) === 'cancel') {
    await cancelMessage(deps.db, message.id);
    return;
  }
  try {
    const { sid } = await deps.sender.send({
      to: message.toPhone,
      body: message.body,
      sender: message.sender,
      statusCallback: `${deps.publicBaseUrl}/api/twilio/status?message=${String(message.id)}`,
    });
    await markSent(deps.db, message.id, sid, new Date());
  } catch (error) {
    if (error instanceof SendError && error.retryable && message.attempts < MAX_SEND_ATTEMPTS) {
      await requeue(deps.db, message.id, new Date(Date.now() + BACKOFF_MS * message.attempts));
      return;
    }
    console.error(`[outbox] message ${String(message.id)} failed:`, errorMessage(error));
    const code = error instanceof SendError ? error.code : null;
    await markFailed(deps.db, message.id, code);
    if (code === OPTED_OUT_AT_TWILIO) {
      await applyOptOut(deps.db, message.businessId, message.toPhone, 'twilio');
    }
  }
}

export async function runOutbox(deps: Deps): Promise<void> {
  const now = new Date();
  for (const businessId of await listBusinessesWithQueued(deps.db, now)) {
    try {
      const { claimed } = await claimOutbox(deps.db, businessId, now, BATCH);
      for (const message of claimed) await deliver(deps, message);
    } catch (error) {
      console.error(`[outbox] business ${String(businessId)} failed:`, errorMessage(error));
    }
  }
}
