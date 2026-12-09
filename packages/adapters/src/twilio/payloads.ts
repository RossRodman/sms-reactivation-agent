import { z } from 'zod';

const phone = z.string().regex(/^\+[1-9][0-9]{6,14}$/);

export const inboundPayloadSchema = z.object({
  MessageSid: z.string().min(1),
  From: phone,
  To: z.string().min(1),
  Body: z.string().default(''),
  OptOutType: z.string().optional(),
  MessagingServiceSid: z.string().optional(),
});

export const statusPayloadSchema = z.object({
  MessageSid: z.string().min(1),
  MessageStatus: z.string().min(1),
  ErrorCode: z.coerce.number().int().optional(),
});

export type InboundForm = z.infer<typeof inboundPayloadSchema>;
export type StatusForm = z.infer<typeof statusPayloadSchema>;
