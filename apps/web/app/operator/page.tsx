import { Building2 } from 'lucide-react';
import Link from 'next/link';
import { listBusinesses } from '@desk/adapters';
import { Card, CardHeader, EmptyState, StatusBadge } from '@desk/ui';
import { PageHeader } from '@/components/page-header';
import { requireOperator } from '@/lib/auth';
import { db } from '@/lib/db';
import { CreateBusinessForm } from './create-business-form';

export default async function OperatorPage() {
  await requireOperator();
  const businesses = await listBusinesses(db());
  return (
    <>
      <PageHeader title="Businesses" description="Every business served by this deployment." />
      <div className="flex flex-wrap items-start gap-6">
        <Card className="grid min-w-0 flex-[3_1_520px] gap-4" aria-labelledby="businesses-title">
          <CardHeader id="businesses-title" title="All businesses" />
          {businesses.length === 0 ? (
            <EmptyState icon={Building2} title="No businesses yet">
              Create the first business, then set its Twilio sender and invite the owner.
            </EmptyState>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-small">
                <thead className="text-text-muted">
                  <tr className="border-b border-border">
                    <th className="py-2 pr-3 font-medium">Business</th>
                    <th className="py-2 pr-3 font-medium">Twilio</th>
                    <th className="py-2 pr-3 text-right font-medium">Owners</th>
                    <th className="py-2 pr-3 text-right font-medium">Clients</th>
                    <th className="py-2 font-medium">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {businesses.map((business) => (
                    <tr key={business.id} className="border-b border-border last:border-0">
                      <td className="py-3 pr-3">
                        <div className="font-medium">{business.name}</div>
                        <div className="font-mono text-mono-small text-text-muted">
                          {business.slug} · {business.timezone}
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        <StatusBadge
                          status={business.hasSender ? 'twilio.live' : 'twilio.not_configured'}
                        />
                      </td>
                      <td className="py-3 pr-3 text-right tabular-nums">{business.owners}</td>
                      <td className="py-3 pr-3 text-right tabular-nums">
                        {business.activeClients.toLocaleString('en-US')}
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <Link href={`/operator/${business.slug}`}>Manage</Link>
                        <span className="px-2 text-text-subtle">·</span>
                        <Link href={`/businesses/${business.slug}`}>Open console</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <Card className="grid min-w-0 flex-[2_1_320px] gap-4" aria-labelledby="new-business-title">
          <CardHeader id="new-business-title" title="New business" />
          <CreateBusinessForm />
        </Card>
      </div>
    </>
  );
}
