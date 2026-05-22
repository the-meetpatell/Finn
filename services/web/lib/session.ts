import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export interface Session {
  readonly tenantId: string;
  readonly userId: string;
  readonly tenantName: string;
  readonly userName: string;
}

const COOKIE_NAME = 'finn_session';

// NOTE: Phase 1 will replace this with WorkOS. For v0.1 the cookie is a
// development convenience — there is no real authentication boundary here.
// The login page makes this clear.
export const getSessionOrRedirect = async (): Promise<Session> => {
  const c = await cookies();
  const raw = c.get(COOKIE_NAME)?.value;
  if (!raw) redirect('/login');
  try {
    return JSON.parse(raw) as Session;
  } catch {
    redirect('/login');
  }
};

export const getSession = async (): Promise<Session | null> => {
  const c = await cookies();
  const raw = c.get(COOKIE_NAME)?.value;
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Session;
  } catch {
    return null;
  }
};

export const setSession = async (s: Session) => {
  const c = await cookies();
  c.set({
    name: COOKIE_NAME,
    value: JSON.stringify(s),
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
  });
};

export const clearSession = async () => {
  const c = await cookies();
  c.delete(COOKIE_NAME);
};
