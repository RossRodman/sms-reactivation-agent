export type DbViolation = {
  kind: 'unique' | 'check' | 'exclusion' | 'foreign_key';
  constraint: string;
};

const KINDS: Readonly<Record<string, DbViolation['kind']>> = {
  '23505': 'unique',
  '23514': 'check',
  '23P01': 'exclusion',
  '23503': 'foreign_key',
};

export function dbViolation(error: unknown): DbViolation | null {
  if (typeof error !== 'object' || error === null) return null;
  const code = 'code' in error ? error.code : undefined;
  const constraint = 'constraint' in error ? error.constraint : undefined;
  if (typeof code !== 'string') return null;
  const kind = KINDS[code];
  if (kind === undefined) return null;
  return { kind, constraint: typeof constraint === 'string' ? constraint : '' };
}
