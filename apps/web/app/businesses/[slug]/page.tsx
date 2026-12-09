import { Ban, CalendarCheck, MessageSquareReply, Send } from 'lucide-react';
import Link from 'next/link';
import { z } from 'zod';
import { loadOutcomeStats } from '@desk/adapters';
import { Card, CardHeader, EmptyState, Funnel, KpiCard, StatusBadge, cn } from '@desk/ui';
import { PageHeader } from '@/components/page-header';
import { requireBusiness } from '@/lib/auth';
import { db } from '@/lib/db';
import { formatDateTime } from '@/lib/format';

const PERIODS = [7, 30, 90] as const;
const periodSchema = z.coerce
  .number()
  .pipe(z.union(PERIODS.map((days) => z.literal(days))))
  .catch(30);

export default async function DashboardPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ days?: string }>;
}) {
  const { slug } = await params;
  const { business } = await requireBusiness(slug);
  const days = periodSchema.parse((await searchParams).days);
  const to = new Date();
  const from = new Date(to.getTime() - days * 86_400_000);
  const stats = await loadOutcomeStats(db(), business.id, { from, to });
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="What the agent did: texts sent, replies and bookings."
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label="Period"
          className="inline-flex gap-0.5 rounded-sm bg-surface-2 p-1 shadow-[var(--shadow-inset)]"
        >
          {PERIODS.map((option) => (
            <Link
              key={option}
              href={`/businesses/${slug}?days=${String(option)}`}
              aria-current={option === days ? 'page' : undefined}
              className={cn(
                'flex h-8 items-center rounded-xs px-3 text-small font-medium text-text-muted no-underline',
                option === days && 'bg-surface text-text shadow-control',
              )}
            >
              Last {option} days
            </Link>
          ))}
        </nav>
        <span className="text-small text-text-muted">
          {formatDateTime(from, business.timezone)} – {formatDateTime(to, business.timezone)}{' '}
          <span className="font-mono">({business.timezone})</span>
        </span>
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Sent"
          value={stats.sent}
          icon={Send}
          foot={
            stats.sent === 0
              ? 'No campaign texts sent in this period'
              : 'Campaign texts sent or delivered'
          }
        />
        <KpiCard
          label="Replied"
          value={stats.replied}
          icon={MessageSquareReply}
          foot="Conversations with a reply from the client"
        />
        <KpiCard
          label="Booked"
          value={stats.booked}
          icon={CalendarCheck}
          tone="success"
          foot="Confirmed bookings in the calendar"
        />
        <KpiCard
          label="Opted out"
          value={stats.optedOut}
          icon={Ban}
          foot="Clients who asked to stop receiving texts"
        />
      </div>
      <Card className="grid gap-5" aria-labelledby="funnel-title">
        <CardHeader
          id="funnel-title"
          title="Funnel"
          description="Each step as a share of the previous one."
          aside={<StatusBadge status={business.auto_send ? 'campaign.on' : 'campaign.off'} />}
        />
        {stats.sent === 0 && stats.replied === 0 && stats.booked === 0 ? (
          <EmptyState icon={Send} title="Nothing sent yet">
            Once automatic sending is on, the agent texts clients who have not visited for{' '}
            {business.inactivity_days} days and the results appear here.{' '}
            <Link href={`/businesses/${slug}/campaign`}>Open campaign settings</Link>
          </EmptyState>
        ) : (
          <Funnel
            steps={[
              { label: 'Sent', value: stats.sent },
              { label: 'Delivered', value: stats.delivered },
              { label: 'Replied', value: stats.replied },
              { label: 'Booked', value: stats.booked },
            ]}
          />
        )}
      </Card>
    </>
  );
}
