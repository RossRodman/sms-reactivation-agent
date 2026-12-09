import { errorMessage } from '@desk/core';
import twilio from 'twilio';
import type { Sender } from '../db/outbox';

export type SendInput = { to: string; body: string; sender: Sender; statusCallback: string };

export type SmsSender = { send(input: SendInput): Promise<{ sid: string }> };

export class SendError extends Error {
  override readonly name = 'SendError';

  constructor(
    message: string,
    readonly code: number | null,
    readonly retryable: boolean,
  ) {
    super(message);
  }
}

function classify(error: unknown): SendError {
  const status =
    typeof error === 'object' && error !== null && 'status' in error ? error.status : undefined;
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  const message = errorMessage(error);
  const retryable = typeof status === 'number' && (status === 429 || status >= 500);
  return new SendError(message, typeof code === 'number' ? code : null, retryable);
}

export function createTwilioSender(accountSid: string, authToken: string): SmsSender {
  const client = twilio(accountSid, authToken);
  return {
    async send(input) {
      try {
        const message = await client.messages.create({
          to: input.to,
          body: input.body,
          statusCallback: input.statusCallback,
          ...('from' in input.sender
            ? { from: input.sender.from }
            : { messagingServiceSid: input.sender.messagingServiceSid }),
        });
        return { sid: message.sid };
      } catch (error) {
        throw classify(error);
      }
    },
  };
}
