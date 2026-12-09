import { z } from 'zod';

const blankToUndefined = (value: unknown): unknown =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const required = <T extends z.ZodType>(schema: T) => z.preprocess(blankToUndefined, schema);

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

const supabaseShape = {
  NEXT_PUBLIC_SUPABASE_URL: required(z.url({ protocol: /^https?$/ })),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: required(
    z.string().startsWith('sb_publishable_', 'Expected a publishable key (sb_publishable_…)'),
  ),
};

const supabaseSecretShape = {
  SUPABASE_SECRET_KEY: required(
    z.string().startsWith('sb_secret_', 'Expected a secret key (sb_secret_…)'),
  ),
};

const googleShape = {
  GOOGLE_SERVICE_ACCOUNT_EMAIL: required(z.email()),
  GOOGLE_PRIVATE_KEY: required(z.string().includes('PRIVATE KEY', 'Expected a PEM private key')),
};

const publicUrlShape = {
  PUBLIC_BASE_URL: required(
    z.url({ protocol: /^https?$/ }).transform((value) => value.replace(/\/+$/, '')),
  ),
};

export const workerEnvSchema = z.object({
  ...databaseShape,
  ...anthropicShape,
  ...twilioAuthShape,
  ...googleShape,
  ...publicUrlShape,
});

export const supabasePublicEnvSchema = z.object({ ...supabaseShape });

export const webEnvSchema = z.object({
  ...databaseShape,
  ...supabaseShape,
  ...supabaseSecretShape,
  TWILIO_AUTH_TOKEN: twilioAuthShape.TWILIO_AUTH_TOKEN,
  ...publicUrlShape,
});

export const bootstrapEnvSchema = z.object({
  ...databaseShape,
  NEXT_PUBLIC_SUPABASE_URL: supabaseShape.NEXT_PUBLIC_SUPABASE_URL,
  ...supabaseSecretShape,
});

export const calendarEnvSchema = z.object({ ...databaseShape, ...googleShape });

export type CalendarEnv = z.infer<typeof calendarEnvSchema>;
export type WorkerEnv = z.infer<typeof workerEnvSchema>;
export type SupabasePublicEnv = z.infer<typeof supabasePublicEnvSchema>;
export type WebEnv = z.infer<typeof webEnvSchema>;
export type BootstrapEnv = z.infer<typeof bootstrapEnvSchema>;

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
