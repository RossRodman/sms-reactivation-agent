import { ArrowLeft, UserRound } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { findBusinessBySlug, listOwners } from '@desk/adapters';
import { Card, CardHeader, EmptyState } from '@desk/ui';
import { PageHeader } from '@/components/page-header';
import { requireOperator } from '@/lib/auth';
import { db } from '@/lib/db';
import { serverEnv } from '@/lib/env';
import { OwnerForm } from './owner-form';
import { SenderForm } from './sender-form';

export default async function ManageBusinessPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await requireOperator();
  const { slug } = await params;
  const business = await findBusinessBySlug(db(), slug);
  if (business === undefined) notFound();
  const owners = await listOwners(db(), business.id);
  const baseUrl = serverEnv().PUBLIC_BASE_URL;
  return (
    <>
      <PageHeader
        title={business.name}
        description={
          <span className="font-mono">
            {business.slug} · {business.timezone}
          </span>
        }
        actions={
          <Link href={`/businesses/${business.slug}`} className="text-small">
            Open console
          </Link>
        }
      />
      <Link href="/operator" className="-mt-4 inline-flex items-center gap-1 text-small">
        <ArrowLeft aria-hidden className="size-4" />
        All businesses
      </Link>
      <div className="flex flex-wrap items-start gap-6">
        <Card className="grid min-w-0 flex-[1_1_380px] gap-4" aria-labelledby="sender-title">
          <CardHeader
            id="sender-title"
            title="Twilio sender"
            description="One phone number or one Messaging Service. Without a sender nothing is sent."
          />
          <p className="text-small text-text-muted">Twilio webhooks for this sender (HTTP POST):</p>
          <ul className="grid gap-1 text-small">
            <li>
              Incoming messages: <code className="font-mono">{baseUrl}/api/twilio/sms</code>
            </li>
            <li>
              Delivery status: <code className="font-mono">{baseUrl}/api/twilio/status</code>
            </li>
          </ul>
          <SenderForm
            slug={business.slug}
            fromNumber={business.twilio_from_number}
            messagingServiceSid={business.twilio_messaging_service_sid}
          />
        </Card>
        <Card className="grid min-w-0 flex-[1_1_380px] gap-4" aria-labelledby="owners-title">
          <CardHeader
            id="owners-title"
            title="Owners"
            description="Owners see and change only this business."
          />
          {owners.length === 0 ? (
            <EmptyState icon={UserRound} title="No owner yet">
              Create the owner account below and share the temporary password privately.
            </EmptyState>
          ) : (
            <ul className="grid gap-2">
              {owners.map((owner) => (
                <li
                  key={owner.userId}
                  className="flex items-center gap-3 rounded-md bg-surface-2 px-3 py-2 text-small"
                >
                  <UserRound aria-hidden className="size-4 text-text-muted" />
                  <span className="flex-1 truncate">{owner.email}</span>
                </li>
              ))}
            </ul>
          )}
          <OwnerForm slug={business.slug} />
        </Card>
      </div>
    </>
  );
}
