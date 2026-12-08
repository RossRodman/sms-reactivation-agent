import { Alert } from '@desk/ui';
import type { ImportPreview } from './actions';

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="grid gap-0.5 rounded-md bg-surface-2 px-4 py-3">
      <span className="text-overline text-text-muted uppercase">{label}</span>
      <span className={`text-h1 tabular-nums ${tone ?? ''}`}>{value.toLocaleString('en-US')}</span>
    </div>
  );
}

export function ImportPreviewView({ preview }: { preview: ImportPreview }) {
  return (
    <section
      aria-label={`Preview of ${preview.fileName}`}
      className="grid gap-4"
      aria-live="polite"
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Accepted" value={preview.accepted} />
        <Stat label="No consent" value={preview.withoutConsent} />
        <Stat
          label="Rejected"
          value={preview.rejectedTotal}
          tone={preview.rejectedTotal > 0 ? 'text-danger' : ''}
        />
        <Stat
          label="To archive"
          value={preview.archived}
          tone={preview.archived > 0 ? 'text-warning' : ''}
        />
      </div>
      {preview.withoutConsent > 0 ? (
        <Alert tone="info">
          {preview.withoutConsent === 1
            ? '1 client has'
            : `${String(preview.withoutConsent)} clients have`}{' '}
          sms_consent = no. They are imported but never texted.
        </Alert>
      ) : null}
      {preview.rejectedTotal > 0 ? (
        <div className="grid gap-2">
          <h3 className="text-h3">Rejected rows</h3>
          <div className="max-h-72 overflow-auto rounded-md border border-border">
            <table className="w-full text-left text-small">
              <thead className="sticky top-0 bg-surface text-text-muted">
                <tr>
                  <th className="px-3 py-2 font-medium">Row</th>
                  <th className="px-3 py-2 font-medium">external_id</th>
                  <th className="px-3 py-2 font-medium">Reason</th>
                </tr>
              </thead>
              <tbody>
                {preview.rejected.map((row) => (
                  <tr key={`${String(row.row)}-${row.reason}`} className="border-t border-border">
                    <td className="px-3 py-2 tabular-nums">{row.row}</td>
                    <td className="px-3 py-2 font-mono text-mono-small">{row.externalId ?? '—'}</td>
                    <td className="px-3 py-2">{row.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {preview.rejectedTotal > preview.rejected.length ? (
            <p className="text-small text-text-muted">
              Showing the first {preview.rejected.length} of {preview.rejectedTotal}.
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
