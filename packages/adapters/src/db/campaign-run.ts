import type { Kysely } from 'kysely';
import type { Business } from './businesses';
import type { DB } from './schema';

export type OutreachDraftRow = { clientId: number; text: string; segments: number };

export type CampaignRunResult =
  | { created: true; runId: number; queued: number }
  | { created: false; reason: 'auto_send_off' | 'already_ran' };

export async function createCampaignRun(
  db: Kysely<DB>,
  business: Business,
  runOn: string,
  selected: number,
  drafts: readonly OutreachDraftRow[],
): Promise<CampaignRunResult> {
  return db.transaction().execute(async (trx) => {
    const current = await trx
      .selectFrom('businesses')
      .select(['auto_send', 'message_template', 'inactivity_days'])
      .where('id', '=', business.id)
      .forUpdate()
      .executeTakeFirstOrThrow();
    if (!current.auto_send || current.message_template === null) {
      return { created: false, reason: 'auto_send_off' };
    }
    const run = await trx
      .insertInto('campaign_runs')
      .values({
        business_id: business.id,
        run_on: runOn,
        inactivity_days: current.inactivity_days,
        message_template: current.message_template,
      })
      .onConflict((oc) => oc.columns(['business_id', 'run_on']).doNothing())
      .returning('id')
      .executeTakeFirst();
    if (run === undefined) return { created: false, reason: 'already_ran' };
    let queued = 0;
    for (const draft of drafts) {
      const conversation = await trx
        .insertInto('conversations')
        .values({
          business_id: business.id,
          client_id: draft.clientId,
          campaign_run_id: run.id,
        })
        .onConflict((oc) => oc.column('client_id').where('status', '=', 'waiting').doNothing())
        .returning('id')
        .executeTakeFirst();
      if (conversation === undefined) continue;
      await trx
        .insertInto('messages')
        .values({
          business_id: business.id,
          conversation_id: conversation.id,
          direction: 'out',
          purpose: 'outreach',
          body: draft.text,
          segments: draft.segments,
          status: 'queued',
        })
        .execute();
      queued += 1;
    }
    await trx
      .updateTable('campaign_runs')
      .set({ selected, queued, skipped: selected - queued })
      .where('id', '=', run.id)
      .execute();
    return { created: true, runId: run.id, queued };
  });
}
