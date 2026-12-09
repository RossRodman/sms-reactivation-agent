import type { Kysely } from 'kysely';
import {
  checkSendWindow,
  planCampaign,
  selectRecipients,
  type CampaignPlan,
  type RecipientSelection,
} from '@desk/core';
import type { Business } from './businesses';
import { loadCandidates } from './campaign';
import { loadCampaignState } from './campaign-settings';
import type { DB } from './schema';

export type NextRunPreview = {
  plan: CampaignPlan;
  selection: RecipientSelection;
  lastRunOn: string | null;
  lastSuccessfulSyncAt: Date | null;
  nextAllowedAt: Date | null;
};

const MS_PER_DAY = 86_400_000;

export async function selectRunRecipients(
  db: Kysely<DB>,
  business: Business,
  at: Date,
): Promise<RecipientSelection> {
  const lapsedBefore = new Date(at.getTime() - business.inactivity_days * MS_PER_DAY);
  const candidates = await loadCandidates(db, business.id, lapsedBefore);
  return selectRecipients(candidates, {
    now: at,
    inactivityDays: business.inactivity_days,
    cooldownDays: business.cooldown_days,
    dailyLimit: business.daily_limit,
  });
}

export async function previewNextRun(
  db: Kysely<DB>,
  business: Business,
  now: Date,
): Promise<NextRunPreview> {
  const state = await loadCampaignState(db, business.id);
  const plan = planCampaign({
    now,
    timeZone: business.timezone,
    sendFrom: business.send_from,
    sendUntil: business.send_until,
    lastRunOn: state.lastRunOn,
    autoSend: business.auto_send,
    hasSender:
      business.twilio_from_number !== null || business.twilio_messaging_service_sid !== null,
    hasTemplate: business.message_template !== null,
    lastSuccessfulSyncAt: state.lastSuccessfulSyncAt,
    maxDataAgeDays: business.max_data_age_days,
  });
  const selection = await selectRunRecipients(db, business, plan.nextRunAt);
  const window = checkSendWindow(now, {
    timeZone: business.timezone,
    start: business.send_from,
    end: business.send_until,
  });
  return {
    plan,
    selection,
    lastRunOn: state.lastRunOn,
    lastSuccessfulSyncAt: state.lastSuccessfulSyncAt,
    nextAllowedAt: window.allowed ? null : window.nextAt,
  };
}
