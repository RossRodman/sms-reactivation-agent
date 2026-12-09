import { callUs, errorMessage } from '@desk/core';
import {
  MAX_INBOX_ATTEMPTS,
  applyDecision,
  claimInbox,
  loadDialogContext,
  retryInbox,
  type ClaimedConversation,
} from '@desk/adapters';
import { mapLimit } from '../concurrency';
import { handleConversation } from '../dialog/handle-conversation';
import type { Deps } from '../deps';

const BATCH = 10;
const CONCURRENCY = 3;
const BACKOFF_MS = 30_000;

async function giveUp(deps: Deps, claimed: ClaimedConversation): Promise<void> {
  const ctx = await loadDialogContext(deps.db, claimed.businessId, claimed.conversationId);
  await applyDecision(
    deps.db,
    {
      businessId: ctx.businessId,
      conversationId: ctx.conversationId,
      inboundIds: claimed.messageIds,
      claimedAt: claimed.claimedAt,
      agentResult: { gaveUp: true },
      reply: ctx.optedOut ? null : { body: callUs(ctx.contactPhone), segments: 1 },
      conversationStatus: ctx.conversationStatus === 'booked' ? null : 'closed',
      optOutPhone: null,
    },
    new Date(),
  );
}

async function handleOne(deps: Deps, claimed: ClaimedConversation): Promise<void> {
  try {
    await handleConversation(deps, claimed, new Date());
    return;
  } catch (error) {
    console.error(
      `[inbox] conversation ${String(claimed.conversationId)} failed:`,
      errorMessage(error),
    );
  }
  if (claimed.attempts >= MAX_INBOX_ATTEMPTS) {
    try {
      await giveUp(deps, claimed);
      return;
    } catch (error) {
      console.error(
        `[inbox] fallback for conversation ${String(claimed.conversationId)} failed:`,
        errorMessage(error),
      );
    }
  }
  await retryInbox(
    deps.db,
    claimed.messageIds,
    claimed.attempts,
    new Date(Date.now() + BACKOFF_MS * claimed.attempts),
  );
}

export async function runInbox(deps: Deps): Promise<void> {
  const claimed = await claimInbox(deps.db, new Date(), BATCH);
  await mapLimit(claimed, CONCURRENCY, (item) => handleOne(deps, item));
}
