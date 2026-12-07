import { parse } from 'csv-parse/sync';
import { z } from 'zod';

const recordsSchema = z.array(z.record(z.string(), z.string()));

export function parseCsv(text: string): Record<string, string>[] {
  const records: unknown = parse(text, {
    bom: true,
    columns: (header: string[]) => header.map((name) => name.trim().toLowerCase()),
    skip_empty_lines: true,
    trim: true,
  });
  return recordsSchema.parse(records);
}
