import type { z } from 'zod';

export type ActionState =
  | { status: 'idle' }
  | { status: 'ok'; message: string }
  | { status: 'error'; message: string; fieldErrors: Record<string, string> };

export const IDLE: ActionState = { status: 'idle' };

export const ok = (message: string): ActionState => ({ status: 'ok', message });

export const fail = (message: string, fieldErrors: Record<string, string> = {}): ActionState => ({
  status: 'error',
  message,
  fieldErrors,
});

export const NOT_ALLOWED = fail('You do not have access to this business.');

export function invalid(error: z.ZodError): ActionState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'form';
    fieldErrors[key] ??= issue.message;
  }
  return fail('Check the highlighted fields.', fieldErrors);
}

export const formText = (formData: FormData, key: string): string => {
  const value = formData.get(key);
  return typeof value === 'string' ? value : '';
};
