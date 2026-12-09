import { formatSlotTime, localDateString } from '@desk/core';
import type { FreeSlot } from '@desk/adapters';

export type OfferedSlot = FreeSlot & { id: string };

const MAX_SLOTS = 50;
const MAX_PER_DAY = 8;

function spread<T>(items: readonly T[], count: number): T[] {
  if (items.length <= count) return [...items];
  if (count <= 1) return items.slice(0, count);
  const step = (items.length - 1) / (count - 1);
  return Array.from({ length: count }, (_, index) => items[Math.round(index * step)] as T);
}

export function pickSlots(slots: readonly FreeSlot[], timeZone: string): OfferedSlot[] {
  const byDay = new Map<string, FreeSlot[]>();
  for (const slot of slots) {
    const day = localDateString(slot.start, timeZone);
    const daySlots = byDay.get(day);
    if (daySlots === undefined) byDay.set(day, [slot]);
    else daySlots.push(slot);
  }
  const picked: FreeSlot[] = [];
  const perDay = Math.max(MAX_PER_DAY, Math.floor(MAX_SLOTS / byDay.size));
  for (const daySlots of byDay.values()) {
    if (picked.length >= MAX_SLOTS) break;
    picked.push(...spread(daySlots, Math.min(perDay, MAX_SLOTS - picked.length)));
  }
  return picked.map((slot, index) => ({ ...slot, id: `s${String(index + 1)}` }));
}

export const slotLabel = (slot: { staffName: string; start: Date }, timeZone: string): string =>
  `${formatSlotTime(slot.start, timeZone)} with ${slot.staffName}`;
