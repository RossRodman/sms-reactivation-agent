import type { Kysely } from 'kysely';
import type { CampaignSettings } from '@desk/core';
import type { DB } from './schema';

export type CampaignState = {
  lastRunOn: string | null;
  lastSuccessfulSyncAt: Date | null;
};

export async function loadCampaignState(
  db: Kysely<DB>,
  businessId: number,
): Promise<CampaignState> {
  const [run, sync] = await Promise.all([
    db
      .selectFrom('campaign_runs')
      .select((eb) => eb.fn.max('run_on').as('value'))
      .where('business_id', '=', businessId)
      .executeTakeFirst(),
    db
      .selectFrom('sync_runs')
      .select((eb) => eb.fn.max('finished_at').as('value'))
      .where('business_id', '=', businessId)
      .where('status', '=', 'succeeded')
      .executeTakeFirst(),
  ]);
  return {
    lastRunOn: run?.value ?? null,
    lastSuccessfulSyncAt: sync?.value ?? null,
  };
}

export async function saveCampaignSettings(
  db: Kysely<DB>,
  businessId: number,
  settings: CampaignSettings,
): Promise<{ cancelled: number }> {
  return db.transaction().execute(async (trx) => {
    await trx
      .updateTable('businesses')
      .set({
        auto_send: settings.autoSend,
        message_template: settings.messageTemplate,
        inactivity_days: settings.inactivityDays,
        cooldown_days: settings.cooldownDays,
        send_from: settings.sendFrom,
        send_until: settings.sendUntil,
        hourly_limit: settings.hourlyLimit,
        daily_limit: settings.dailyLimit,
        max_data_age_days: settings.maxDataAgeDays,
      })
      .where('id', '=', businessId)
      .execute();
    if (settings.autoSend) return { cancelled: 0 };
    const cancelled = await trx
      .updateTable('messages')
      .set({ status: 'cancelled' })
      .where('business_id', '=', businessId)
      .where('direction', '=', 'out')
      .where('purpose', '=', 'outreach')
      .where('status', '=', 'queued')
      .executeTakeFirst();
    return { cancelled: Number(cancelled.numUpdatedRows) };
  });
}
