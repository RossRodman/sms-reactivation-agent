import { applyDeliveryStatus, statusPayloadSchema } from '@desk/adapters';
import { db } from '@/lib/db';
import { forbidden, readSignedForm } from '@/lib/twilio-request';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<Response> {
  const form = await readSignedForm(request, '/api/twilio/status');
  if (form === null) return forbidden();
  const parsed = statusPayloadSchema.safeParse(form);
  if (!parsed.success) return new Response('Bad request', { status: 400 });
  const messageParam = new URL(request.url).searchParams.get('message');
  const messageId = messageParam === null ? null : Number(messageParam);
  await applyDeliveryStatus(
    db(),
    {
      messageId: messageId !== null && Number.isSafeInteger(messageId) ? messageId : null,
      messageSid: parsed.data.MessageSid,
      status: parsed.data.MessageStatus,
      errorCode: parsed.data.ErrorCode,
    },
    new Date(),
  );
  return new Response(null, { status: 204 });
}
