import { NextResponse } from 'next/server';
import { clearSession, setSession } from '../../../lib/session';

// Dev-only: phase 1 replaces this with WorkOS.
export const POST = async (req: Request): Promise<Response> => {
  const form = await req.formData();
  const email = String(form.get('email') ?? '').trim();
  const tenant = String(form.get('tenant') ?? '').trim();
  if (!email || !tenant) {
    return NextResponse.redirect(new URL('/login', req.url), 303);
  }
  await setSession({
    tenantId: tenant,
    userId: email,
    tenantName: tenant,
    userName: email.split('@')[0] ?? email,
  });
  return NextResponse.redirect(new URL('/dashboard', req.url), 303);
};

export const DELETE = async (): Promise<Response> => {
  await clearSession();
  return new Response(null, { status: 204 });
};
