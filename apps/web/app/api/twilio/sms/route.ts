import { inboundPayloadSchema, recordInbound, twimlReply } from '@desk/adapters';
import { db } from '@/lib/db';
import { forbidden, readSignedForm, xml } from '@/lib/twilio-request';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<Response> {
  const form = await readSignedForm(request, '/api/twilio/sms');
  if (form === null) return forbidden();
  const parsed = inboundPayloadSchema.safeParse(form);
  if (!parsed.success) return new Response('Bad request', { status: 400 });
  const payload = parsed.data;
  const outcome = await recordInbound(
    db(),
    {
      messageSid: payload.MessageSid,
      from: payload.From,
      to: payload.To,
      body: payload.Body,
      optOutType: payload.OptOutType,
      messagingServiceSid: payload.MessagingServiceSid,
    },
    new Date(),
  );
  return xml(twimlReply(outcome.kind === 'keyword' ? outcome.reply : null));
}
