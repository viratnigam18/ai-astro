import 'server-only';
import { eq } from 'drizzle-orm';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import type { AppDatabase } from '@/db/client';
import { users } from '@/db/schema';
import { getServerConfig } from '@/lib/env';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const SESSION_COOKIE_NAME = 'astrotrade_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export type UserRole = 'user' | 'researcher' | 'admin';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

function getSecretKey(): Uint8Array {
  const { authSecret } = getServerConfig();
  return new TextEncoder().encode(authSecret);
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    email: user.email,
    name: user.name,
    role: user.role,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ['HS256'],
    });
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.email !== 'string' ||
      typeof payload.name !== 'string' ||
      (payload.role !== 'user' && payload.role !== 'researcher' && payload.role !== 'admin')
    ) {
      return null;
    }
    return {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(user: SessionUser): Promise<void> {
  const token = await signSessionToken(user);
  const { nodeEnv } = getServerConfig();
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: nodeEnv === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * Resolves the authenticated session user from the HTTP-only cookie and verifies
 * that the account still exists in PostgreSQL (failing closed after deletion).
 */
export async function getSessionUser(db: AppDatabase): Promise<SessionUser | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || !user.email) {
      return null;
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('id, email, name, role')
      .eq('id', user.id)
      .maybeSingle();

    const role: UserRole =
      profile?.role === 'admin' || profile?.role === 'researcher' ? profile.role : 'user';
    const metaName =
      typeof user.user_metadata?.name === 'string' && user.user_metadata.name.trim().length > 0
        ? user.user_metadata.name.trim()
        : (user.email.split('@')[0] ?? 'User');

    return {
      id: user.id,
      email: profile?.email ?? user.email,
      name: profile?.name ?? metaName,
      role,
    };
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }
  const verified = await verifySessionToken(token);
  if (!verified) {
    return null;
  }
  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
    })
    .from(users)
    .where(eq(users.id, verified.id))
    .limit(1);

  return row ?? null;
}

export async function requireSessionUser(db: AppDatabase): Promise<SessionUser> {
  const user = await getSessionUser(db);
  if (!user) {
    throw new AuthError('Authentication required.', 401);
  }
  return user;
}

export async function requireRole(db: AppDatabase, allowedRoles: UserRole[]): Promise<SessionUser> {
  const user = await requireSessionUser(db);
  if (!allowedRoles.includes(user.role)) {
    throw new AuthError('Insufficient permissions for this resource.', 403);
  }
  return user;
}

export class AuthError extends Error {
  constructor(
    message: string,
    public readonly statusCode: 401 | 403 = 401,
  ) {
    super(message);
    this.name = 'AuthError';
  }
}
