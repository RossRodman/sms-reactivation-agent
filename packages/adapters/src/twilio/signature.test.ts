import twilio from 'twilio';
import { describe, expect, it } from 'vitest';
import { verifyTwilioSignature } from './signature';

const authToken = 'test-auth-token';
const url = 'https://desk.example.com/api/twilio/sms';
const params = { MessageSid: 'SM123', From: '+380501234567', Body: 'Friday?' };

describe('verifyTwilioSignature', () => {
  it('accepts the signature Twilio computes and rejects forgeries', () => {
    const signature = twilio.getExpectedTwilioSignature(authToken, url, params);
    expect(verifyTwilioSignature({ authToken, signature, url, params })).toBe(true);
    expect(
      verifyTwilioSignature({ authToken, signature, url, params: { ...params, Body: 'STOP' } }),
    ).toBe(false);
    expect(verifyTwilioSignature({ authToken: 'other', signature, url, params })).toBe(false);
    expect(verifyTwilioSignature({ authToken, signature: null, url, params })).toBe(false);
  });
});
