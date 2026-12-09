import { z } from 'zod';
import { containsOptOutLine, draftOutreach, moneyTerms } from '@desk/core';
import type { Claude } from './client';
import { OUTREACH_SYSTEM, outreachUser } from './prompts';

export const draftSchema = z.object({ message: z.string().trim().min(1).max(600) });

export type OutreachClient = {
  firstName: string;
  daysSinceVisit: number | null;
  lastService: string | null;
  lastStaff: string | null;
};

export type OutreachInput = {
  businessName: string;
  template: string;
  footer: string;
  client: OutreachClient;
};

export type OutreachText = { text: string; segments: number };

function problem(message: string, input: OutreachInput): string | null {
  const draft = draftOutreach(message, input.footer);
  if (draft.body === '') return 'The message is empty after removing unsupported characters.';
  if (draft.tooLong) return 'The message is too long; keep it under two SMS segments.';
  if (containsOptOutLine(draft.body)) return 'Do not add opt-out wording; the system adds it.';
  const allowed = new Set(moneyTerms(input.template));
  if (moneyTerms(draft.body).some((term) => !allowed.has(term))) {
    return 'Do not mention prices, discounts or offers that are not in the template.';
  }
  return null;
}

export async function draftOutreachText(
  claude: Claude,
  input: OutreachInput,
): Promise<OutreachText | null> {
  let feedback: string | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const result = await claude.structured({
      system: OUTREACH_SYSTEM,
      user: outreachUser(input, feedback),
      schema: draftSchema,
      maxTokens: 2000,
    });
    feedback = problem(result.message, input);
    if (feedback === null) {
      const draft = draftOutreach(result.message, input.footer);
      return { text: draft.text, segments: draft.segments };
    }
  }
  return null;
}
