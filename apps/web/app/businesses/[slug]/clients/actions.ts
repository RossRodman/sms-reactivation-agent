'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  prepareClientImport,
  previewClientImport,
  type PreparedClientImport,
  type RejectedRow,
} from '@desk/core';
import {
  ArchiveCountChangedError,
  importClients,
  listActiveExternalIds,
  parseCsv,
  type Business,
} from '@desk/adapters';
import { authorizeBusinessEdit } from '@/lib/auth';
import { db } from '@/lib/db';

const SOURCE = 'csv';
const MAX_BYTES = 4 * 1024 * 1024;
const SHOWN_REJECTED = 100;

const fileSchema = z
  .instanceof(File, { error: 'Choose a CSV file' })
  .refine((file) => file.size > 0, 'The file is empty')
  .refine((file) => file.size <= MAX_BYTES, 'The file is larger than 4 MB')
  .refine((file) => file.name.toLowerCase().endsWith('.csv'), 'Upload a .csv file');

export type ImportPreview = {
  status: 'preview';
  fileName: string;
  accepted: number;
  withoutConsent: number;
  archived: number;
  rejectedTotal: number;
  rejected: RejectedRow[];
};

export type ImportOutcome =
  ImportPreview | { status: 'imported'; message: string } | { status: 'error'; message: string };

async function readImport(
  slug: string,
  formData: FormData,
): Promise<{ business: Business; fileName: string; prepared: PreparedClientImport } | string> {
  const access = await authorizeBusinessEdit(slug);
  if (access === null) return 'You do not have access to this business.';
  const file = fileSchema.safeParse(formData.get('file'));
  if (!file.success) return file.error.issues[0]?.message ?? 'Choose a CSV file';
  let rows: Record<string, string>[];
  try {
    rows = parseCsv(await file.data.text());
  } catch {
    return 'The file could not be read as CSV. Check the header row and quotes.';
  }
  const prepared = prepareClientImport(rows, { timeZone: access.business.timezone });
  return { business: access.business, fileName: file.data.name, prepared };
}

export async function previewImportAction(
  slug: string,
  formData: FormData,
): Promise<ImportOutcome> {
  const read = await readImport(slug, formData);
  if (typeof read === 'string') return { status: 'error', message: read };
  const active = await listActiveExternalIds(db(), read.business.id, SOURCE);
  const preview = previewClientImport(read.prepared, active);
  return {
    status: 'preview',
    fileName: read.fileName,
    accepted: preview.accepted,
    withoutConsent: preview.withoutConsent,
    archived: preview.archived,
    rejectedTotal: preview.rejected.length,
    rejected: preview.rejected.slice(0, SHOWN_REJECTED),
  };
}

export async function runImportAction(slug: string, formData: FormData): Promise<ImportOutcome> {
  const expected = z.coerce.number().int().min(0).safeParse(formData.get('expectedArchived'));
  if (!expected.success)
    return { status: 'error', message: 'Preview the file again before importing.' };
  const read = await readImport(slug, formData);
  if (typeof read === 'string') return { status: 'error', message: read };
  if (read.prepared.clients.length === 0) {
    return { status: 'error', message: 'The file has no valid client rows.' };
  }
  try {
    const result = await importClients(db(), {
      businessId: read.business.id,
      source: SOURCE,
      prepared: read.prepared,
      expectedArchived: expected.data,
    });
    revalidatePath(`/businesses/${slug}`, 'layout');
    return {
      status: 'imported',
      message: `Imported ${String(result.accepted)} clients, archived ${String(result.archived)}, rejected ${String(result.rejected)}.`,
    };
  } catch (error) {
    if (error instanceof ArchiveCountChangedError) {
      revalidatePath(`/businesses/${slug}/clients`);
      return {
        status: 'error',
        message: `The client list changed since the preview: ${String(error.actual)} would now be archived. Preview the file again.`,
      };
    }
    throw error;
  }
}
