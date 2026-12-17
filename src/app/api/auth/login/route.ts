import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { handleApiError } from '@/lib/http';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { LoginInputSchema } from '@/modules/auth/schemas';
import { authenticateUser } from '@/modules/auth/service';
import { setSessionCookie } from '@/modules/auth/session';
import { sbEnsureProfile, sbRecordAudit } from '@/modules/supabase/data';

export async function POST(request: Request) {
  try {
    const body = await request.json();

    if (isSupabaseConfigured()) {
      const input = LoginInputSchema.parse(body);
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: input.email,
        password: input.password,
      });

      if (error || !data.user || !data.user.email) {
        return NextResponse.json(
          { error: error?.message ?? 'Invalid email or password.' },
          { status: 401 },
        );
      }

      const fallbackName =
        typeof data.user.user_metadata?.name === 'string'
          ? data.user.user_metadata.name
          : (data.user.email.split('@')[0] ?? 'User');

      const user = await sbEnsureProfile({
        id: data.user.id,
        email: data.user.email,
        name: fallbackName,
      });

      await sbRecordAudit({
        actorUserId: user.id,
        action: 'user.logged_in',
        resourceType: 'session',
        resourceId: user.id,
        outcome: 'success',
        metadata: { provider: 'supabase' },
      });

      return NextResponse.json({ user, provider: 'supabase' });
    }

    const db = await getDb();
    const user = await authenticateUser(db, body);
    await setSessionCookie(user);

    return NextResponse.json({ user, provider: 'local-postgres' });
  } catch (error) {
    return handleApiError(error, 'auth.login');
  }
}
