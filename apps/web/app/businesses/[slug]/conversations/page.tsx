import { MessagesSquare } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { listConversations } from '@desk/adapters';
import { Card, ConversationList, EmptyState, type StatusKey } from '@desk/ui';
import { PageHeader } from '@/components/page-header';
import { requireBusiness } from '@/lib/auth';
import { db } from '@/lib/db';
import { formatDateTime, formatPhone } from '@/lib/format';

const PAGE_SIZE = 25;
const pageSchema = z.coerce.number().int().min(1).max(1000).catch(1);

const STATUSES: Record<string, StatusKey> = {
  waiting: 'conversation.waiting',
  booked: 'conversation.booked',
  opted_out: 'conversation.opted_out',
  closed: 'conversation.closed',
};

export default async function ConversationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const { business, canEdit } = await requireBusiness(slug);
  if (!canEdit) notFound();
  const page = pageSchema.parse((await searchParams).page);
  const { rows, hasMore } = await listConversations(db(), business.id, {
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  });
  const base = `/businesses/${slug}/conversations`;
  return (
    <>
      <PageHeader title="Conversations" description="Texts between the agent and your clients." />
      <Card className="grid gap-4">
        {rows.length === 0 ? (
          <EmptyState icon={MessagesSquare} title="No conversations yet">
            Conversations appear here after the agent sends its first texts.
          </EmptyState>
        ) : (
          <ConversationList
            linkAs={Link}
            items={rows.map((row) => ({
              id: row.id,
              href: `${base}/${String(row.id)}`,
              name: row.clientName,
              phone: formatPhone(row.clientPhone),
              status: STATUSES[row.status] ?? 'conversation.closed',
              preview:
                row.lastBody === null
                  ? 'No messages'
                  : `${row.lastDirection === 'in' ? 'Client' : 'Agent'}: ${row.lastBody}`,
              time: formatDateTime(row.lastMessageAt, business.timezone),
            }))}
          />
        )}
        <nav aria-label="Pages" className="flex justify-between text-small">
          {page > 1 ? <Link href={`${base}?page=${String(page - 1)}`}>Newer</Link> : <span />}
          {hasMore ? <Link href={`${base}?page=${String(page + 1)}`}>Older</Link> : null}
        </nav>
      </Card>
    </>
  );
}
