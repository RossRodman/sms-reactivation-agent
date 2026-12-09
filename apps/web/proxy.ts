import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { parseEnv, supabasePublicEnvSchema } from '@desk/core';

const PUBLIC_PATHS = ['/login'];
const WEBHOOK_PREFIX = '/api/twilio/';

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith(WEBHOOK_PREFIX)) return NextResponse.next();
  const env = parseEnv(supabasePublicEnvSchema, process.env);
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );
  const { data } = await supabase.auth.getClaims();
  const signedIn = typeof data?.claims.sub === 'string';
  const isPublic = PUBLIC_PATHS.includes(request.nextUrl.pathname);
  if (!signedIn && !isPublic) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  if (signedIn && isPublic) {
    return NextResponse.redirect(new URL('/', request.url));
  }
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
