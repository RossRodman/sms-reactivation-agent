import {
  formatSlotTime,
  inPartOfDay,
  localDateString,
  resolveSlotSearch,
  type SlotSearch,
  type SlotWish,
} from '@desk/core';
import { extractSlotWish, listFreeSlots, type DialogContext } from '@desk/adapters';
import type { Deps } from '../deps';
import { pickSlots, type OfferedSlot } from './slots';

export type SlotPlan = { search: SlotSearch; wish: SlotWish | null };
export type SlotOffer = { slots: OfferedSlot[]; unavailableStaff: number[] };

const LEAD_MS = 60 * 60_000;
const NEAREST_DAYS = 14;
const HORIZON_DAYS = 30;

export async function planSlotSearch(
  deps: Deps,
  ctx: DialogContext,
  now: Date,
): Promise<SlotPlan | null> {
  if (ctx.activeBooking !== null || ctx.conversationStatus === 'booked') return null;
  const wish = await extractSlotWish(deps.claude, {
    today: `${localDateString(now, ctx.timeZone)} (${formatSlotTime(now, ctx.timeZone)})`,
    history: ctx.history,
  });
  const search = resolveSlotSearch(wish, {
    now,
    timeZone: ctx.timeZone,
    leadMs: LEAD_MS,
    nearestDays: NEAREST_DAYS,
    horizonDays: HORIZON_DAYS,
  });
  return { search, wish };
}

export async function offeredSlots(
  deps: Deps,
  ctx: DialogContext,
  plan: SlotPlan | null,
): Promise<SlotOffer> {
  if (plan === null) return { slots: [], unavailableStaff: [] };
  const { search } = plan;
  const inRange = await listFreeSlots(deps.db, deps.calendar, ctx.businessId, search.range);
  const free =
    inRange.slots.length > 0 || search.range === search.nearest
      ? inRange
      : await listFreeSlots(deps.db, deps.calendar, ctx.businessId, search.nearest);
  const preferred = free.slots.filter((slot) =>
    inPartOfDay(slot.start, ctx.timeZone, search.partOfDay),
  );
  return {
    slots: pickSlots(preferred.length > 0 ? preferred : free.slots, ctx.timeZone),
    unavailableStaff: free.unavailable.map((entry) => entry.staffId),
  };
}
