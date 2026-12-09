import twilio from 'twilio';

export function twimlReply(body: string | null): string {
  const response = new twilio.twiml.MessagingResponse();
  if (body !== null) response.message(body);
  return response.toString();
}
