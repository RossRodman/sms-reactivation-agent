import { z } from 'zod';

const blankToUndefined = (value: unknown): unknown =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const required = <T extends z.ZodType>(schema: T) => z.preprocess(blankToUndefined, schema);

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(blankToUndefined, schema.optional());

const databaseShape = {
  DATABASE_URL: required(z.url({ protocol: /^postgres(ql)?$/ })),
};

const anthropicShape = {
  ANTHROPIC_API_KEY: required(z.string().trim().min(1)),
};

const twilioAuthShape = {
  TWILIO_ACCOUNT_SID: required(z.string().regex(/^AC[0-9a-f]{32}$/i, 'Expected an AC… SID')),
  TWILIO_AUTH_TOKEN: required(z.string().trim().min(1)),
};

const twilioSenderShape = {
  TWILIO_FROM_NUMBER: optional(z.string().regex(/^\+[1-9]\d{6,14}$/, 'Expected E.164')),
  TWILIO_MESSAGING_SERVICE_SID: optional(
    z.string().regex(/^MG[0-9a-f]{32}$/i, 'Expected an MG… SID'),
  ),
};

const supabaseShape = {
  NEXT_PUBLIC_SUPABASE_URL: required(z.url({ protocol: /^https?$/ })),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: required(
    z.string().startsWith('sb_publishable_', 'Expected a publishable key (sb_publishable_…)'),
  ),
};

const publicUrlShape = {
  PUBLIC_BASE_URL: required(z.url({ protocol: /^https?$/ })),
};

export const workerEnvSchema = z
  .object({ ...databaseShape, ...anthropicShape, ...twilioAuthShape, ...twilioSenderShape })
  .refine((env) => env.TWILIO_FROM_NUMBER ?? env.TWILIO_MESSAGING_SERVICE_SID, {
    error: 'Set TWILIO_FROM_NUMBER or TWILIO_MESSAGING_SERVICE_SID',
    path: ['TWILIO_FROM_NUMBER'],
  });

export const webEnvSchema = z.object({
  ...databaseShape,
  ...twilioAuthShape,
  ...supabaseShape,
  ...publicUrlShape,
});

export type WorkerEnv = z.infer<typeof workerEnvSchema>;
export type WebEnv = z.infer<typeof webEnvSchema>;

export class EnvError extends Error {
  override readonly name = 'EnvError';

  constructor(readonly problems: readonly string[]) {
    super(`Invalid environment configuration:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  }
}

export function parseEnv<T extends z.ZodType>(
  schema: T,
  source: Record<string, string | undefined>,
): z.infer<T> {
  const result = schema.safeParse(source);
  if (result.success) return result.data;
  const problems = result.error.issues.map((issue) => {
    const key = issue.path.join('.') || '(root)';
    return issue.code === 'invalid_type' && issue.input === undefined
      ? `${key}: missing`
      : `${key}: ${issue.message}`;
  });
  throw new EnvError(problems);
}
