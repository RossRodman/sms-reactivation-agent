import { z } from 'zod';
import type { Interval } from '../availability/free-slots';
import { addLocalDays, getZonedParts, zonedTimeToUtc } from '../schedule/zoned-time';

const MS_PER_DAY = 86_400_000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const PARTS_OF_DAY = ['any', 'morning', 'afternoon', 'evening'] as const;
export type PartOfDay = (typeof PARTS_OF_DAY)[number];

export const slotWishSchema = z.object({
  from: z.string().nullable(),
  to: z.string().nullable(),
  partOfDay: z.enum(PARTS_OF_DAY),
});

export type SlotWish = z.infer<typeof slotWishSchema>;

export type SlotSearch = { range: Interval; nearest: Interval; partOfDay: PartOfDay };

export type SlotSearchLimits = {
  now: Date;
  timeZone: string;
  leadMs: number;
  nearestDays: number;
  horizonDays: number;
};

type LocalDate = { year: number; month: number; day: number };

function parseLocalDate(value: string | null): LocalDate | null {
  const match = value === null ? null : ISO_DATE.exec(value);
  if (match === null) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  return { year, month, day };
}

const startOf = (date: LocalDate, timeZone: string): Date =>
  zonedTimeToUtc({ ...date, hour: 0, minute: 0 }, timeZone);

export function resolveSlotSearch(wish: SlotWish | null, limits: SlotSearchLimits): SlotSearch {
  const earliest = new Date(limits.now.getTime() + limits.leadMs);
  const latest = new Date(limits.now.getTime() + limits.horizonDays * MS_PER_DAY);
  const nearest = {
    start: earliest,
    end: new Date(limits.now.getTime() + limits.nearestDays * MS_PER_DAY),
  };
  const partOfDay = wish?.partOfDay ?? 'any';
  const from = parseLocalDate(wish?.from ?? null);
  const to = parseLocalDate(wish?.to ?? null) ?? from;
  if (from === null || to === null) return { range: nearest, nearest, partOfDay };
  const lastDay = addLocalDays(to.year, to.month, to.day, 1);
  const start = Math.max(startOf(from, limits.timeZone).getTime(), earliest.getTime());
  const end = Math.min(startOf(lastDay, limits.timeZone).getTime(), latest.getTime());
  if (end <= start) return { range: nearest, nearest, partOfDay };
  return { range: { start: new Date(start), end: new Date(end) }, nearest, partOfDay };
}

export function inPartOfDay(start: Date, timeZone: string, partOfDay: PartOfDay): boolean {
  const { hour } = getZonedParts(start, timeZone);
  if (partOfDay === 'morning') return hour < 12;
  if (partOfDay === 'afternoon') return hour >= 12 && hour < 17;
  if (partOfDay === 'evening') return hour >= 17;
  return true;
}
