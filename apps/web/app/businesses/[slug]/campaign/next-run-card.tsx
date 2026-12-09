import Link from 'next/link';
import type { ReactNode } from 'react';
import type { CampaignBlocker, SkipReason } from '@desk/core';
import type { Business, NextRunPreview } from '@desk/adapters';
import { Alert, Card, CardHeader, StatusBadge } from '@desk/ui';
import { formatDateTime, formatTime } from '@/lib/format';

const SKIP_LABELS: Record<SkipReason, string> = {
  no_consent: 'No SMS consent',
  opted_out: 'Opted out',
  active_conversation: 'Conversation in progress',
  upcoming_appointment: 'Already booked',
  cooldown: 'Texted recently',
  daily_limit: 'Over the daily limit',
};

function blockerText(
  blocker: CampaignBlocker,
  business: Business,
  lastSync: Date | null,
): { title: string; body: ReactNode } {
  switch (blocker) {
    case 'auto_send_off':
      return {
        title: 'Automatic sending is off',
        body: 'Turn it on in the settings to start texting.',
      };
    case 'no_sender':
      return {
        title: 'No Twilio sender',
        body: 'The operator has to set a phone number or Messaging Service for this business.',
      };
    case 'no_template':
      return { title: 'No message yet', body: 'Write the first message in the settings.' };
    case 'no_data':
      return {
        title: 'No client data',
        body: (
          <>
            <Link href={`/businesses/${business.slug}/clients`}>Import clients</Link> before the
            first run.
          </>
        ),
      };
    case 'stale_data':
      return {
        title: 'Client data is out of date',
        body: (
          <>
            The last import was {lastSync ? formatDateTime(lastSync, business.timezone) : 'never'};
            sending pauses when data is older than {business.max_data_age_days} days.{' '}
            <Link href={`/businesses/${business.slug}/clients`}>Import a fresh file</Link>.
          </>
        ),
      };
  }
}

export function NextRunCard({
  business,
  preview,
}: {
  business: Business;
  preview: NextRunPreview;
}) {
  const { plan, selection, lastRunOn, lastSuccessfulSyncAt, nextAllowedAt } = preview;
  const ready = plan.blockers.length === 0;
  const skipped = (Object.entries(selection.skipped) as [SkipReason, number][]).filter(
    ([, count]) => count > 0,
  );
  return (
    <aside className="flex min-w-0 flex-[2_1_320px] flex-col gap-4">
      <Card className="grid gap-4" aria-labelledby="next-run-title">
        <CardHeader
          id="next-run-title"
          title="Next run"
          description="Based on the saved settings."
          aside={
            <StatusBadge
              status={ready ? 'campaign.on' : 'campaign.blocked'}
              label={ready ? 'Ready' : 'Will not send'}
            />
          }
        />
        <div className="grid gap-1">
          <div className="text-kpi tabular-nums">
            {selection.recipients.length.toLocaleString('en-US')}
          </div>
          <p className="text-small text-text-muted">
            {selection.recipients.length === 1 ? 'client' : 'clients'}{' '}
            {ready ? 'will get a text on ' : 'would get a text on '}
            <b className="text-text">{formatDateTime(plan.nextRunAt, business.timezone)}</b>{' '}
            <span className="font-mono">({business.timezone})</span>
          </p>
        </div>
        <dl className="grid gap-2 border-t border-border pt-3 text-small">
          <div className="flex justify-between gap-3">
            <dt className="text-text-muted">Not visited for {business.inactivity_days}+ days</dt>
            <dd className="tabular-nums">{selection.lapsed}</dd>
          </div>
          {skipped.map(([reason, count]) => (
            <div key={reason} className="flex justify-between gap-3">
              <dt className="text-text-muted">Skipped: {SKIP_LABELS[reason]}</dt>
              <dd className="tabular-nums">{count}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-3 border-t border-border pt-2">
            <dt className="text-text-muted">Last run</dt>
            <dd>{lastRunOn ?? 'Never'}</dd>
          </div>
        </dl>
      </Card>
      {plan.blockers.map((blocker) => {
        const text = blockerText(blocker, business, lastSuccessfulSyncAt);
        return (
          <Alert
            key={blocker}
            tone={blocker === 'auto_send_off' ? 'info' : 'warning'}
            title={text.title}
          >
            {text.body}
          </Alert>
        );
      })}
      {nextAllowedAt === null ? null : (
        <Alert tone="info">
          Next allowed send at{' '}
          <b className="tabular-nums">{formatTime(nextAllowedAt, business.timezone)}</b>{' '}
          <span className="font-mono">({business.timezone})</span>
        </Alert>
      )}
    </aside>
  );
}
