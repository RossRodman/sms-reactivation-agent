import { checkSendWindow } from '../schedule/send-window';
import { getZonedParts } from '../schedule/zoned-time';

export type CampaignDueInput = {
  now: Date;
  timeZone: string;
  sendFrom: string;
  sendUntil: string;
  lastRunOn: string | null;
  lastSuccessfulSyncAt: Date | null;
  maxDataAgeDays: number;
};

export type CampaignDue =
  | { due: true; runOn: string }
  | { due: false; reason: 'already_ran' | 'outside_window' | 'stale_data' };

const MS_PER_DAY = 86_400_000;

function localDate(now: Date, timeZone: string): string {
  const { year, month, day } = getZonedParts(now, timeZone);
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function campaignDue(input: CampaignDueInput): CampaignDue {
  const runOn = localDate(input.now, input.timeZone);
  if (input.lastRunOn !== null && input.lastRunOn >= runOn)
    return { due: false, reason: 'already_ran' };
  const window = { timeZone: input.timeZone, start: input.sendFrom, end: input.sendUntil };
  if (!checkSendWindow(input.now, window).allowed) return { due: false, reason: 'outside_window' };
  if (
    input.lastSuccessfulSyncAt === null ||
    input.now.getTime() - input.lastSuccessfulSyncAt.getTime() > input.maxDataAgeDays * MS_PER_DAY
  ) {
    return { due: false, reason: 'stale_data' };
  }
  return { due: true, runOn };
}
