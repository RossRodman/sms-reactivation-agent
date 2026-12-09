import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { loadThread } from '@desk/adapters';
import { Card, ChatThread, StatusBadge, type StatusKey } from '@desk/ui';
import { PageHeader } from '@/components/page-header';
import { requireBusiness } from '@/lib/auth';
import { db } from '@/lib/db';
import { formatDateTime, formatPhone } from '@/lib/format';

const CONVERSATION: Record<string, StatusKey> = {
  waiting: 'conversation.waiting',
  booked: 'conversation.booked',
  opted_out: 'conversation.opted_out',
  closed: 'conversation.closed',
};

const MESSAGE: Record<string, StatusKey> = {
  queued: 'message.queued',
  sending: 'message.sending',
  sent: 'message.sent',
  delivered: 'message.delivered',
  undelivered: 'message.undelivered',
  failed: 'message.failed',
  cancelled: 'message.cancelled',
};

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const { business, canEdit } = await requireBusiness(slug);
  const conversationId = Number(id);
  if (!canEdit || !Number.isSafeInteger(conversationId)) notFound();
  const thread = await loadThread(db(), business.id, conversationId);
  if (thread === undefined) notFound();
  const events =
    thread.booking === null
      ? []
      : [
          {
            id: 'booking',
            text: `Booking ${thread.booking.status}: ${thread.booking.staffName}, ${formatDateTime(thread.booking.start, business.timezone)}`,
          },
        ];
  return (
    <>
      <PageHeader
        title={thread.clientName}
        description={<span className="font-mono">{formatPhone(thread.clientPhone)}</span>}
        actions={<StatusBadge status={CONVERSATION[thread.status] ?? 'conversation.closed'} />}
      />
      <Link
        href={`/businesses/${slug}/conversations`}
        className="-mt-4 inline-flex items-center gap-1 text-small"
      >
        <ArrowLeft aria-hidden className="size-4" />
        All conversations
      </Link>
      <Card>
        <ChatThread
          events={events}
          bubbles={thread.messages.map((message) => ({
            id: message.id,
            direction: message.direction,
            body: message.body,
            time: formatDateTime(message.createdAt, business.timezone),
            status: message.direction === 'out' ? (MESSAGE[message.status] ?? null) : null,
          }))}
        />
      </Card>
    </>
  );
}
