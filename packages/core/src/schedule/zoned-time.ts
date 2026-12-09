export type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

export type LocalDateTime = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};

const MS_PER_DAY = 86_400_000;

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function pickTimeZone(candidates: readonly (string | null | undefined)[]): string | null {
  return candidates.find((c): c is string => typeof c === 'string' && isValidTimeZone(c)) ?? null;
}

export function getZonedParts(instant: Date, timeZone: string): ZonedParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  });
  const values: Record<string, number> = {};
  for (const part of formatter.formatToParts(instant)) {
    if (part.type !== 'literal') values[part.type] = Number(part.value);
  }
  const { year = 0, month = 0, day = 0, hour = 0, minute = 0, second = 0 } = values;
  return { year, month, day, hour, minute, second };
}

function offsetMs(utcMs: number, timeZone: string): number {
  const p = getZonedParts(new Date(utcMs), timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

function firstShiftedSecond(lo: number, hi: number, timeZone: string): number {
  const base = offsetMs(lo, timeZone);
  let low = Math.floor(lo / 1000);
  let high = Math.floor(hi / 1000);
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    if (offsetMs(mid * 1000, timeZone) === base) low = mid;
    else high = mid;
  }
  return high * 1000;
}

export function zonedTimeToUtc(local: LocalDateTime, timeZone: string): Date {
  const localMs = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute);
  const before = offsetMs(localMs - MS_PER_DAY, timeZone);
  const after = offsetMs(localMs + MS_PER_DAY, timeZone);
  const candidates = [...new Set([localMs - before, localMs - after])];
  const valid = candidates.filter((c) => c + offsetMs(c, timeZone) === localMs);
  if (valid.length > 0) return new Date(Math.min(...valid));
  const lo = Math.min(...candidates);
  const hi = Math.max(...candidates);
  return new Date(firstShiftedSecond(lo, hi, timeZone));
}

export function addLocalDays(
  year: number,
  month: number,
  day: number,
  days: number,
): { year: number; month: number; day: number } {
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

export function localDateString(instant: Date, timeZone: string): string {
  const { year, month, day } = getZonedParts(instant, timeZone);
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
