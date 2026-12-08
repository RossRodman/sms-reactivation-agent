import { checkSendWindow } from '../schedule/send-window';
import {
  addLocalDays,
  getZonedParts,
  localDateString,
  zonedTimeToUtc,
} from '../schedule/zoned-time';

export type CampaignBlocker =
  'auto_send_off' | 'no_sender' | 'no_template' | 'no_data' | 'stale_data';

export type CampaignPlanInput = {
  now: Date;
  timeZone: string;
  sendFrom: string;
  sendUntil: string;
  lastRunOn: string | null;
  autoSend: boolean;
  hasSender: boolean;
  hasTemplate: boolean;
  lastSuccessfulSyncAt: Date | null;
  maxDataAgeDays: number;
};

export type CampaignPlan = { nextRunAt: Date; blockers: CampaignBlocker[] };

const MS_PER_DAY = 86_400_000;

function nextRunAt(input: CampaignPlanInput): Date {
  const { now, timeZone, sendFrom, sendUntil, lastRunOn } = input;
  const ranToday = lastRunOn !== null && lastRunOn >= localDateString(now, timeZone);
  const check = checkSendWindow(now, { timeZone, start: sendFrom, end: sendUntil });
  if (!ranToday) return check.allowed ? now : check.nextAt;
  const local = getZonedParts(now, timeZone);
  const [hour = 0, minute = 0] = sendFrom.split(':').map(Number);
  const tomorrow = addLocalDays(local.year, local.month, local.day, 1);
  return zonedTimeToUtc({ ...tomorrow, hour, minute }, timeZone);
}

export function planCampaign(input: CampaignPlanInput): CampaignPlan {
  const runAt = nextRunAt(input);
  const blockers: CampaignBlocker[] = [];
  if (!input.autoSend) blockers.push('auto_send_off');
  if (!input.hasSender) blockers.push('no_sender');
  if (!input.hasTemplate) blockers.push('no_template');
  if (input.lastSuccessfulSyncAt === null) blockers.push('no_data');
  else if (
    runAt.getTime() - input.lastSuccessfulSyncAt.getTime() >
    input.maxDataAgeDays * MS_PER_DAY
  ) {
    blockers.push('stale_data');
  }
  return { nextRunAt: runAt, blockers };
}
