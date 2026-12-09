import twilio from 'twilio';

export type SignedRequest = {
  authToken: string;
  signature: string | null;
  url: string;
  params: Record<string, string>;
};

export function verifyTwilioSignature(request: SignedRequest): boolean {
  if (request.signature === null || request.signature === '') return false;
  return twilio.validateRequest(request.authToken, request.signature, request.url, request.params);
}
