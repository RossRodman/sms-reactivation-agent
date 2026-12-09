import { campaignDue, errorMessage } from '@desk/core';
import {
  createCampaignRun,
  draftOutreachText,
  listAutoSendBusinesses,
  loadCampaignState,
  loadDraftClients,
  selectRunRecipients,
  withAdvisoryLock,
  type Business,
  type DraftClient,
  type OutreachDraftRow,
} from '@desk/adapters';
import { mapLimit } from '../concurrency';
import type { Deps } from '../deps';

const LOCK_NAMESPACE = 7001;
const DRAFT_CONCURRENCY = 4;
const RETRY_AFTER_MS = 5 * 60_000;
const MS_PER_DAY = 86_400_000;

const retryAt = new Map<number, number>();

function daysSince(date: Date | null, now: Date): number | null {
  return date === null ? null : Math.floor((now.getTime() - date.getTime()) / MS_PER_DAY);
}

type DraftAttempt = { ok: true; draft: OutreachDraftRow | null } | { ok: false };

async function draftFor(
  deps: Deps,
  business: Business,
  template: string,
  client: DraftClient,
  now: Date,
): Promise<DraftAttempt> {
  try {
    const draft = await draftOutreachText(deps.claude, {
      businessName: business.name,
      template,
      footer: business.sms_footer,
      client: {
        firstName: client.name.trim().split(/\s+/)[0] ?? client.name,
        daysSinceVisit: daysSince(client.lastVisitAt, now),
        lastService: client.lastService,
        lastStaff: client.lastStaff,
      },
    });
    return {
      ok: true,
      draft:
        draft === null ? null : { clientId: client.id, text: draft.text, segments: draft.segments },
    };
  } catch (error) {
    console.error(`[campaign] draft failed for client ${String(client.id)}:`, errorMessage(error));
    return { ok: false };
  }
}

async function runBusiness(deps: Deps, business: Business, now: Date): Promise<void> {
  const template = business.message_template;
  const hasSender =
    business.twilio_from_number !== null || business.twilio_messaging_service_sid !== null;
  if (template === null || !hasSender) return;
  if ((retryAt.get(business.id) ?? 0) > now.getTime()) return;
  const state = await loadCampaignState(deps.db, business.id);
  const due = campaignDue({
    now,
    timeZone: business.timezone,
    sendFrom: business.send_from,
    sendUntil: business.send_until,
    lastRunOn: state.lastRunOn,
    lastSuccessfulSyncAt: state.lastSuccessfulSyncAt,
    maxDataAgeDays: business.max_data_age_days,
  });
  if (!due.due) return;
  const selection = await selectRunRecipients(deps.db, business, now);
  const clients = await loadDraftClients(deps.db, business.id, selection.recipients);
  const attempts = await mapLimit(clients, DRAFT_CONCURRENCY, (client) =>
    draftFor(deps, business, template, client, now),
  );
  if (attempts.some((attempt) => !attempt.ok)) {
    retryAt.set(business.id, now.getTime() + RETRY_AFTER_MS);
    console.error(`[campaign] drafting failed for business ${String(business.id)}; retrying later`);
    return;
  }
  const drafts = attempts.flatMap((attempt) =>
    attempt.ok && attempt.draft !== null ? [attempt.draft] : [],
  );
  const result = await createCampaignRun(
    deps.db,
    business,
    due.runOn,
    selection.recipients.length,
    drafts,
  );
  if (result.created) {
    console.log(
      `[campaign] business ${String(business.id)}: queued ${String(result.queued)} of ${String(selection.recipients.length)}`,
    );
  }
}

export async function runCampaigns(deps: Deps): Promise<void> {
  const businesses = await listAutoSendBusinesses(deps.db);
  for (const business of businesses) {
    try {
      await withAdvisoryLock(deps.db, LOCK_NAMESPACE, business.id, () =>
        runBusiness(deps, business, new Date()),
      );
    } catch (error) {
      console.error(`[campaign] business ${String(business.id)} failed:`, errorMessage(error));
    }
  }
}
