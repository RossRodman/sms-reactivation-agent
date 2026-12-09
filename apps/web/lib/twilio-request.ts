import 'server-only';
import { verifyTwilioSignature } from '@desk/adapters';
import { serverEnv } from './env';

export async function readSignedForm(
  request: Request,
  pathname: string,
): Promise<Record<string, string> | null> {
  const env = serverEnv();
  const form = await request.formData();
  const params: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value === 'string') params[key] = value;
  }
  const valid = verifyTwilioSignature({
    authToken: env.TWILIO_AUTH_TOKEN,
    signature: request.headers.get('x-twilio-signature'),
    url: `${env.PUBLIC_BASE_URL}${pathname}${new URL(request.url).search}`,
    params,
  });
  return valid ? params : null;
}

export const forbidden = (): Response => new Response('Forbidden', { status: 403 });

export const xml = (body: string): Response =>
  new Response(body, { headers: { 'Content-Type': 'text/xml' } });
