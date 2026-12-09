import { z } from 'zod';

export const MAX_OFFERED_SLOTS = 3;

const replyText = z.string().trim().min(1).max(320);

const questionSchema = z.object({ intent: z.literal('question'), reply: replyText });
const declineSchema = z.object({ intent: z.literal('decline'), reply: replyText });
const optOutSchema = z.object({ intent: z.literal('opt_out') });
const cannotHelpSchema = z.object({ intent: z.literal('cannot_help') });

export type ReplyDecision =
  | { intent: 'book'; slotId: string }
  | { intent: 'offer'; slotIds: string[] }
  | { intent: 'question'; reply: string }
  | { intent: 'decline'; reply: string }
  | { intent: 'opt_out' }
  | { intent: 'cannot_help' };

export function buildReplySchema(slotIds: readonly string[]): z.ZodType<ReplyDecision> {
  const [first, ...rest] = slotIds;
  const base = [questionSchema, declineSchema, optOutSchema, cannotHelpSchema] as const;
  if (first === undefined) return z.discriminatedUnion('intent', base);
  const slotId = z.enum([first, ...rest]);
  return z.discriminatedUnion('intent', [
    z.object({ intent: z.literal('book'), slotId }),
    z.object({
      intent: z.literal('offer'),
      slotIds: z.array(slotId).min(1).max(MAX_OFFERED_SLOTS),
    }),
    ...base,
  ]);
}

export const replyWireSchema = z.object({
  intent: z.enum(['book', 'offer', 'question', 'decline', 'opt_out', 'cannot_help']),
  slotId: z.string().nullable(),
  slotIds: z.array(z.string()),
  reply: z.string().nullable(),
});

export type ReplyWire = z.infer<typeof replyWireSchema>;

export function fromReplyWire(wire: ReplyWire): unknown {
  switch (wire.intent) {
    case 'book':
      return { intent: wire.intent, slotId: wire.slotId };
    case 'offer':
      return { intent: wire.intent, slotIds: wire.slotIds };
    case 'question':
    case 'decline':
      return { intent: wire.intent, reply: wire.reply };
    case 'opt_out':
    case 'cannot_help':
      return { intent: wire.intent };
  }
}
