import { checkSendWindow } from '../schedule/send-window';
import { getZonedParts, zonedTimeToUtc } from '../schedule/zoned-time';

export type OutreachGateInput = {
  now: Date;
  timeZone: string;
  sendFrom: string;
  sendUntil: string;
  autoSend: boolean;
  hasSender: boolean;
  lastSuccessfulSyncAt: Date | null;
  maxDataAgeDays: number;
  sentLastHour: number;
  sentToday: number;
  hourlyLimit: number;
  dailyLimit: number;
};

export type OutreachGateReason =
  'auto_send_off' | 'no_sender' | 'outside_window' | 'stale_data' | 'hourly_limit' | 'daily_limit';

export type OutreachGate = { ok: true; budget: number } | { ok: false; reason: OutreachGateReason };

const MS_PER_DAY = 86_400_000;

export function outreachGate(input: OutreachGateInput): OutreachGate {
  if (!input.autoSend) return { ok: false, reason: 'auto_send_off' };
  if (!input.hasSender) return { ok: false, reason: 'no_sender' };
  const window = { timeZone: input.timeZone, start: input.sendFrom, end: input.sendUntil };
  if (!checkSendWindow(input.now, window).allowed) return { ok: false, reason: 'outside_window' };
  const syncedAt = input.lastSuccessfulSyncAt;
  if (
    syncedAt === null ||
    input.now.getTime() - syncedAt.getTime() > input.maxDataAgeDays * MS_PER_DAY
  ) {
    return { ok: false, reason: 'stale_data' };
  }
  const hourly = input.hourlyLimit - input.sentLastHour;
  const daily = input.dailyLimit - input.sentToday;
  if (hourly <= 0) return { ok: false, reason: 'hourly_limit' };
  if (daily <= 0) return { ok: false, reason: 'daily_limit' };
  return { ok: true, budget: Math.min(hourly, daily) };
}

export function startOfLocalDay(now: Date, timeZone: string): Date {
  const { year, month, day } = getZonedParts(now, timeZone);
  return zonedTimeToUtc({ year, month, day, hour: 0, minute: 0 }, timeZone);
}
