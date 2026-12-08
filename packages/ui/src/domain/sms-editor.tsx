'use client';

import { CircleAlert, Lock } from 'lucide-react';
import { MAX_SMS_SEGMENTS, draftOutreach } from '@desk/core/sms';
import type { ReactNode } from 'react';
import { Alert } from '../base/alert';
import { Button } from '../base/button';
import { Field } from '../base/field';
import { cn } from '../cn';

const visible = (value: string) => (value === ' ' ? 'NBSP' : value);

export type SmsEditorProps = {
  name: string;
  label: ReactNode;
  help?: ReactNode;
  value: string;
  onChange: (value: string) => void;
  footer: string;
};

export function SmsEditor({ name, label, help, value, onChange, footer }: SmsEditorProps) {
  const draft = draftOutreach(value, footer);
  const needsCleanup = value.trim() !== '' && !draft.clean;
  const fill = Math.min((draft.chars / draft.maxChars) * 100, 100);
  return (
    <Field name={name} label={label} help={help}>
      {(control) => (
        <div className="grid gap-2">
          <div
            className={cn(
              'rounded-md border border-border-strong bg-surface-2 shadow-[var(--shadow-inset)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus',
              (draft.tooLong || control['aria-invalid']) && 'border-danger',
            )}
          >
            <textarea
              {...control}
              value={value}
              onChange={(event) => {
                onChange(event.target.value);
              }}
              rows={4}
              aria-invalid={draft.tooLong || control['aria-invalid']}
              aria-describedby={[
                control['aria-describedby'],
                `${control.id}-count`,
                `${control.id}-changes`,
              ]
                .filter(Boolean)
                .join(' ')}
              placeholder="Hi! It's been a while since your last visit. Want us to find you a time this week?"
              className="block min-h-26 w-full resize-y rounded-md border-0 bg-transparent px-4 py-3 text-body leading-[22px] text-text outline-none placeholder:text-text-subtle"
            />
            <div
              title="Added automatically to the first message of a campaign"
              className="mx-3 mb-3 flex items-center gap-2 rounded-sm border border-dashed border-border-strong bg-surface px-3 py-2 text-small text-text-muted"
            >
              <Lock aria-hidden className="size-3.5 shrink-0" />
              <span>{draft.footer}</span>
              <span className="ml-auto text-text-subtle">auto · first message only</span>
            </div>
          </div>
          <div
            id={`${control.id}-count`}
            aria-live="polite"
            className="flex flex-wrap items-center gap-3 font-mono text-mono-small text-text-muted"
          >
            <b className={cn('tabular-nums', draft.tooLong ? 'text-danger' : 'text-text')}>
              {draft.chars} chars · {draft.segments} {draft.segments === 1 ? 'segment' : 'segments'}
            </b>
            <div className="h-1.5 min-w-[120px] flex-1 overflow-hidden rounded-full bg-surface-2 shadow-[var(--shadow-inset)]">
              <div
                className={cn('h-full rounded-full', draft.tooLong ? 'bg-danger' : 'bg-accent')}
                style={{ width: `${String(fill)}%` }}
              />
            </div>
            <span>
              limit {MAX_SMS_SEGMENTS} segments · {draft.maxChars} chars
            </span>
          </div>
          {draft.tooLong ? (
            <p className="flex items-center gap-1.5 text-small text-danger">
              <CircleAlert aria-hidden className="size-4" />
              Shorten by about {draft.chars - draft.maxChars} characters
            </p>
          ) : null}
          <div id={`${control.id}-changes`} aria-live="polite">
            {needsCleanup ? (
              <Alert
                tone="warning"
                title={
                  draft.changes.length > 0
                    ? `${String(draft.changes.length)} characters will change`
                    : 'Spacing will be tidied'
                }
                action={
                  <Button
                    size="sm"
                    onClick={() => {
                      onChange(draft.body);
                    }}
                  >
                    Apply
                  </Button>
                }
              >
                SMS uses the basic character set; these are replaced or removed.
                {draft.changes.length > 0 ? (
                  <span className="mt-2 flex flex-wrap gap-1.5">
                    {draft.changes.map((change) => (
                      <code
                        key={change.from}
                        className="rounded-xs border border-border bg-surface px-1.5 font-mono text-mono-small"
                      >
                        <del className="text-danger">{visible(change.from)}</del> →{' '}
                        {change.to === '' ? (
                          <span className="text-text-muted">removed</span>
                        ) : (
                          change.to
                        )}
                      </code>
                    ))}
                  </span>
                ) : null}
              </Alert>
            ) : null}
          </div>
        </div>
      )}
    </Field>
  );
}

export function SmsPreview({
  text,
  footer,
  sender,
}: {
  text: string;
  footer: string;
  sender: string;
}) {
  const draft = draftOutreach(text, footer);
  return (
    <div className="flex flex-col items-end gap-1 rounded-md bg-surface-2 p-4">
      {draft.body === '' ? (
        <p className="self-stretch text-small text-text-muted">
          Write the message to see the preview.
        </p>
      ) : (
        <div className="max-w-[88%] rounded-[14px_14px_6px_14px] bg-accent px-3.5 py-2.5 whitespace-pre-wrap text-on-accent">
          {draft.body}
          <span className="mt-1.5 block border-t border-dashed border-current pt-1.5 text-small opacity-85">
            {draft.footer}
          </span>
        </div>
      )}
      <span className="text-caption text-text-muted">{sender}</span>
    </div>
  );
}
