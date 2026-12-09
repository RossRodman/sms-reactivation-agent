import {
  buildReplySchema,
  checkAgentText,
  fromReplyWire,
  replyWireSchema,
  type ReplyDecision,
  type ReplyWire,
  errorMessage,
} from '@desk/core';
import type { Claude } from './client';
import { REPLY_SYSTEM, replyUser, type SlotChoice } from './prompts';

export type ReplyInput = {
  businessName: string;
  contactPhone: string | null;
  clientName: string;
  history: readonly { direction: 'in' | 'out'; body: string }[];
  slots: readonly SlotChoice[];
  booked: string | null;
  now: string;
};

export type ReplyFallback = 'claude_error' | 'invalid_output' | 'text_rejected';

export type ReplyResult = {
  decision: ReplyDecision;
  text: string | null;
  segments: number;
  fallback: ReplyFallback | null;
};

export async function decideReply(claude: Claude, input: ReplyInput): Promise<ReplyResult> {
  const schema = buildReplySchema(input.slots.map((slot) => slot.id));
  let feedback: string | null = null;
  let fallback: ReplyFallback = 'claude_error';
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let wire: ReplyWire;
    try {
      wire = await claude.structured({
        system: REPLY_SYSTEM,
        user: replyUser({ ...input, feedback }),
        schema: replyWireSchema,
        maxTokens: 2000,
      });
    } catch (error) {
      console.error('[claude] reply failed:', errorMessage(error));
      fallback = 'claude_error';
      continue;
    }
    const parsed = schema.safeParse(fromReplyWire(wire));
    if (!parsed.success) {
      fallback = 'invalid_output';
      feedback = 'The output did not match the schema or used a slot id that is not listed.';
      continue;
    }
    const decision = parsed.data;
    if (decision.intent !== 'question' && decision.intent !== 'decline') {
      return { decision, text: null, segments: 0, fallback: null };
    }
    const checked = checkAgentText(decision.reply);
    if (checked.ok) {
      return { decision, text: checked.text, segments: checked.segments, fallback: null };
    }
    fallback = 'text_rejected';
    feedback = `The reply text was rejected (${checked.reason}).`;
  }
  return { decision: { intent: 'cannot_help' }, text: null, segments: 0, fallback };
}
