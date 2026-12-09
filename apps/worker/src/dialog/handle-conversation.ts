import {
  bookingConfirmation,
  callUs,
  formatSlotTime,
  noTimesReply,
  slotOffer,
  slotTaken,
  type ReplyDecision,
} from '@desk/core';
import {
  applyDecision,
  bookSlot,
  decideReply,
  loadDialogContext,
  type ClaimedConversation,
  type DecisionOutcome,
  type DialogContext,
} from '@desk/adapters';
import type { Deps } from '../deps';
import { offeredSlots, planSlotSearch, type SlotPlan } from './slot-search';
import { slotLabel, type OfferedSlot } from './slots';

type Reply = { body: string; segments: number } | null;

type Step = {
  reply: Reply;
  status: DecisionOutcome['conversationStatus'];
  result: Record<string, unknown>;
  optOut?: boolean;
};

const canned = (body: string): Reply => ({ body, segments: 1 });

function offerText(ctx: DialogContext, slots: readonly OfferedSlot[]): string {
  return slots.length === 0
    ? noTimesReply(ctx.contactPhone)
    : slotOffer(
        slots.map((slot) => ({
          staffName: slot.staffName,
          start: slot.start,
          timeZone: ctx.timeZone,
        })),
      );
}

async function book(
  deps: Deps,
  ctx: DialogContext,
  slot: OfferedSlot,
  plan: SlotPlan | null,
): Promise<Step> {
  const outcome = await bookSlot(deps.db, deps.calendar, {
    businessId: ctx.businessId,
    conversationId: ctx.conversationId,
    clientId: ctx.clientId,
    staffId: slot.staffId,
    slotStart: slot.start,
    slotEnd: slot.end,
  });
  const result = { intent: 'book', slotId: slot.id, booked: outcome.ok };
  if (outcome.ok) {
    const text = bookingConfirmation({
      staffName: slot.staffName,
      start: slot.start,
      timeZone: ctx.timeZone,
    });
    return {
      reply: canned(text),
      status: 'booked',
      result: { ...result, bookingId: outcome.bookingId },
    };
  }
  if (outcome.reason === 'already_booked') {
    const existing = (await loadDialogContext(deps.db, ctx.businessId, ctx.conversationId))
      .activeBooking;
    if (existing !== null) {
      const text = bookingConfirmation({
        staffName: existing.staffName,
        start: existing.start,
        timeZone: ctx.timeZone,
      });
      return {
        reply: canned(text),
        status: 'booked',
        result: { ...result, reason: 'already_booked' },
      };
    }
  }
  if (outcome.reason === 'slot_unavailable') {
    const { slots: fresh } = await offeredSlots(deps, ctx, plan);
    const text = `${slotTaken()} ${offerText(ctx, fresh.slice(0, 3))}`;
    return { reply: canned(text), status: null, result: { ...result, reason: outcome.reason } };
  }
  return {
    reply: canned(callUs(ctx.contactPhone)),
    status: 'closed',
    result: { ...result, reason: outcome.reason },
  };
}

async function step(
  deps: Deps,
  ctx: DialogContext,
  decision: ReplyDecision,
  text: string | null,
  segments: number,
  slots: readonly OfferedSlot[],
  plan: SlotPlan | null,
): Promise<Step> {
  switch (decision.intent) {
    case 'book': {
      const slot = slots.find((candidate) => candidate.id === decision.slotId);
      if (slot === undefined) throw new Error('slot id missing from offered list');
      return book(deps, ctx, slot, plan);
    }
    case 'offer': {
      const chosen = slots.filter((slot) => decision.slotIds.includes(slot.id));
      return { reply: canned(offerText(ctx, chosen)), status: null, result: { ...decision } };
    }
    case 'question':
      return {
        reply: { body: text ?? '', segments },
        status: null,
        result: { intent: 'question' },
      };
    case 'decline':
      return {
        reply: { body: text ?? '', segments },
        status: 'closed',
        result: { intent: 'decline' },
      };
    case 'opt_out':
      return { reply: null, status: null, result: { intent: 'opt_out' }, optOut: true };
    case 'cannot_help':
      return {
        reply: canned(callUs(ctx.contactPhone)),
        status: ctx.conversationStatus === 'booked' ? null : 'closed',
        result: { intent: 'cannot_help' },
      };
  }
}

export async function handleConversation(
  deps: Deps,
  claimed: ClaimedConversation,
  now: Date,
): Promise<void> {
  const ctx = await loadDialogContext(deps.db, claimed.businessId, claimed.conversationId);
  const base = {
    businessId: ctx.businessId,
    conversationId: ctx.conversationId,
    inboundIds: claimed.messageIds,
    claimedAt: claimed.claimedAt,
  };
  if (ctx.optedOut) {
    await applyDecision(
      deps.db,
      {
        ...base,
        agentResult: { skipped: 'opted_out' },
        reply: null,
        conversationStatus: null,
        optOutPhone: null,
      },
      now,
    );
    return;
  }
  const plan = await planSlotSearch(deps, ctx, now);
  const { slots, unavailableStaff } = await offeredSlots(deps, ctx, plan);
  const verdict = await decideReply(deps.claude, {
    businessName: ctx.businessName,
    contactPhone: ctx.contactPhone,
    clientName: ctx.clientName,
    history: ctx.history,
    slots: slots.map((slot) => ({ id: slot.id, label: slotLabel(slot, ctx.timeZone) })),
    booked: ctx.activeBooking === null ? null : slotLabel(ctx.activeBooking, ctx.timeZone),
    now: formatSlotTime(now, ctx.timeZone),
  });
  const outcome = await step(
    deps,
    ctx,
    verdict.decision,
    verdict.text,
    verdict.segments,
    slots,
    plan,
  );
  await applyDecision(
    deps.db,
    {
      ...base,
      agentResult: {
        ...outcome.result,
        ...(verdict.fallback === null ? {} : { fallback: verdict.fallback }),
        ...(plan === null ? {} : { period: plan.wish ?? 'unknown' }),
        ...(unavailableStaff.length === 0 ? {} : { unavailableStaff }),
      },
      reply: outcome.reply,
      conversationStatus: outcome.status,
      optOutPhone: outcome.optOut === true ? ctx.clientPhone : null,
    },
    now,
  );
}
