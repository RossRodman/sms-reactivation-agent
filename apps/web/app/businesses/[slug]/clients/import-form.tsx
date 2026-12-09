'use client';

import { FileUp } from 'lucide-react';
import { useState, useTransition } from 'react';
import { Alert, Button, ConfirmDialog, Form, TextField, useToast } from '@desk/ui';
import { previewImportAction, runImportAction, type ImportOutcome } from './actions';
import { ImportPreviewView } from './import-preview';

export function ImportForm({ slug }: { slug: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [outcome, setOutcome] = useState<ImportOutcome | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [inputKey, setInputKey] = useState(0);
  const [pending, startTransition] = useTransition();
  const notify = useToast();
  const preview = outcome?.status === 'preview' ? outcome : null;
  const error = outcome?.status === 'error' ? outcome.message : null;

  const send = (action: typeof previewImportAction, extra?: [string, string]) => {
    if (file === null) return;
    const formData = new FormData();
    formData.set('file', file);
    if (extra) formData.set(...extra);
    startTransition(async () => {
      const result = await action(slug, formData);
      setConfirming(false);
      if (result.status === 'imported') {
        notify('success', 'Import finished', result.message);
        setOutcome(null);
        setFile(null);
        setInputKey((key) => key + 1);
      } else {
        setOutcome(result);
      }
    });
  };

  return (
    <div className="grid gap-4">
      <Form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          send(previewImportAction);
        }}
      >
        <TextField
          key={inputKey}
          name="file"
          label="CSV file"
          error={error}
          fieldClassName="min-w-[240px] flex-1"
          type="file"
          accept=".csv,text/csv"
          required
          className="h-auto py-2"
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? null);
            setOutcome(null);
          }}
        />
        <Button
          type="submit"
          loading={pending && !confirming}
          disabled={file === null}
          icon={<FileUp aria-hidden className="size-4" />}
        >
          Check file
        </Button>
      </Form>
      {preview ? (
        <>
          <ImportPreviewView preview={preview} />
          {preview.accepted === 0 ? (
            <Alert tone="danger" title="Nothing to import">
              Fix the rejected rows and check the file again.
            </Alert>
          ) : (
            <Button
              intent="primary"
              className="justify-self-end"
              onClick={() => {
                setConfirming(true);
              }}
            >
              Import {preview.accepted} clients
            </Button>
          )}
          <ConfirmDialog
            open={confirming}
            onOpenChange={setConfirming}
            title="Replace the client list?"
            confirmLabel={pending ? 'Importing…' : 'Import'}
            intent={preview.archived > 0 ? 'danger' : 'primary'}
            pending={pending}
            onConfirm={() => {
              send(runImportAction, ['expectedArchived', String(preview.archived)]);
            }}
          >
            <p>
              {preview.accepted} clients from {preview.fileName} will be added or updated.
            </p>
            <p>
              <b className="text-text">{preview.archived} will be archived</b> because they are not
              in the file. Archived clients get no texts. Continue?
            </p>
          </ConfirmDialog>
        </>
      ) : null}
    </div>
  );
}
