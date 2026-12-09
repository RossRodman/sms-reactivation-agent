import { addLocalDays, getZonedParts, zonedTimeToUtc } from '../schedule/zoned-time';

export type Interval = { start: Date; end: Date };

export type WorkingWindow = { weekday: number; start: string; end: string };

export type FreeSlotsInput = {
  timeZone: string;
  workingHours: readonly WorkingWindow[];
  busy: readonly Interval[];
  from: Date;
  to: Date;
  slotMinutes: number;
};

const MS_PER_MINUTE = 60_000;

function parseTime(value: string): { hour: number; minute: number } {
  const [hour = 0, minute = 0] = value.split(':').map(Number);
  return { hour, minute };
}

function overlaps(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

export function computeFreeSlots(input: FreeSlotsInput): Interval[] {
  const { timeZone, workingHours, busy, from, to, slotMinutes } = input;
  if (!Number.isInteger(slotMinutes) || slotMinutes < 1) {
    throw new RangeError('slotMinutes must be an integer of at least 1');
  }
  const slotMs = slotMinutes * MS_PER_MINUTE;
  const first = getZonedParts(from, timeZone);
  const last = getZonedParts(to, timeZone);
  const dayCount =
    Math.round(
      (Date.UTC(last.year, last.month - 1, last.day) -
        Date.UTC(first.year, first.month - 1, first.day)) /
        86_400_000,
    ) + 1;
  const slots: Interval[] = [];
  for (let offset = 0; offset < dayCount; offset += 1) {
    const date = addLocalDays(first.year, first.month, first.day, offset);
    const weekday = new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay() || 7;
    for (const window of workingHours.filter((w) => w.weekday === weekday)) {
      const open = zonedTimeToUtc({ ...date, ...parseTime(window.start) }, timeZone).getTime();
      const close = zonedTimeToUtc({ ...date, ...parseTime(window.end) }, timeZone).getTime();
      for (let start = open; start + slotMs <= close; start += slotMs) {
        const slot = { start: new Date(start), end: new Date(start + slotMs) };
        if (slot.start < from || slot.end > to) continue;
        if (busy.some((interval) => overlaps(slot, interval))) continue;
        slots.push(slot);
      }
    }
  }
  return slots.sort((a, b) => a.start.getTime() - b.start.getTime());
}
