import { History } from 'lucide-react';
import { listSyncRuns } from '@desk/adapters';
import { Card, CardHeader, EmptyState, StatusBadge } from '@desk/ui';
import { PageHeader } from '@/components/page-header';
import { requireBusiness } from '@/lib/auth';
import { db } from '@/lib/db';
import { formatDateTime } from '@/lib/format';
import { ImportForm } from './import-form';

const COLUMNS = [
  ['external_id', 'required, your system’s client id'],
  ['name', 'required'],
  ['phone', 'required, international format'],
  ['sms_consent', 'required, yes or no'],
  ['last_visit_at', 'YYYY-MM-DD or ISO 8601 with offset'],
  ['next_appointment_at', 'same format, optional'],
  ['last_service, last_staff', 'optional'],
] as const;

export default async function ClientsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { business } = await requireBusiness(slug);
  const runs = await listSyncRuns(db(), business.id, 20);
  return (
    <>
      <PageHeader
        title="Clients"
        description="Upload the full client list from your system. The file replaces the previous one."
      />
      <div className="flex flex-wrap items-start gap-6">
        <Card className="grid min-w-0 flex-[3_1_520px] gap-4" aria-labelledby="import-title">
          <CardHeader
            id="import-title"
            title="Import clients"
            description="Nothing changes until you confirm the preview."
          />
          <ImportForm slug={slug} />
        </Card>
        <Card className="grid min-w-0 flex-[2_1_320px] gap-3" aria-labelledby="format-title">
          <CardHeader id="format-title" title="File format" description="CSV with a header row." />
          <dl className="grid gap-2 text-small">
            {COLUMNS.map(([column, note]) => (
              <div key={column} className="grid gap-0.5">
                <dt className="font-mono text-mono-small">{column}</dt>
                <dd className="text-text-muted">{note}</dd>
              </div>
            ))}
          </dl>
          <p className="text-small text-text-muted">
            Dates without an offset use <span className="font-mono">{business.timezone}</span>.
            Clients missing from the file are archived.
          </p>
        </Card>
      </div>
      <Card className="grid gap-4" aria-labelledby="history-title">
        <CardHeader id="history-title" title="Import history" />
        {runs.length === 0 ? (
          <EmptyState icon={History} title="No imports yet">
            Each import is listed here with how many rows were accepted, rejected and archived.
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-small">
              <thead className="text-text-muted">
                <tr className="border-b border-border">
                  <th className="py-2 pr-3 font-medium">Started ({business.timezone})</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 pr-3 text-right font-medium">Accepted</th>
                  <th className="py-2 pr-3 text-right font-medium">Rejected</th>
                  <th className="py-2 text-right font-medium">Archived</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.id} className="border-b border-border last:border-0">
                    <td className="py-2.5 pr-3">
                      {formatDateTime(run.startedAt, business.timezone)}
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge status={`sync.${run.status}`} />
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{run.accepted}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{run.rejected}</td>
                    <td className="py-2.5 text-right tabular-nums">{run.archived}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
