import 'server-only';
import { dbViolation } from '@desk/adapters';
import { fail, type ActionState } from './action-state';

export function fromDbError(error: unknown, messages: Record<string, string>): ActionState {
  const violation = dbViolation(error);
  if (violation === null) throw error;
  const message = messages[violation.constraint] ?? messages[violation.kind];
  if (message === undefined) throw error;
  return fail(message);
}
