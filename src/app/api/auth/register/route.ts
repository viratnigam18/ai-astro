import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { handleApiError } from '@/lib/http';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { RegisterInputSchema } from '@/modules/auth/schemas';
import { registerUser } from '@/modules/auth/service';
import { setSessionCookie } from '@/modules/auth/session';
import { sbEnsureProfile, sbRecordAudit, sbRecordConsent } from '@/modules/supabase/data';

export async function POST(request: Request) {
  try {
    const body = await request.json();

    if (isSupabaseConfigured()) {
      const input = RegisterInputSchema.parse(body);
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.signUp({
        email: input.email,
        password: input.password,
        options: {
          data: { name: input.name },
        },
      });

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      if (!data.user) {
        return NextResponse.json(
          { error: 'Unable to create account in Supabase.' },
          { status: 400 },
        );
      }

      if (!data.session) {
        return NextResponse.json(
          {
            user: null,
            provider: 'supabase',
            requiresEmailConfirmation: true,
            message:
              'Account created in Supabase! Please check your email inbox to confirm your account, then sign in.',
          },
          { status: 201 },
        );
      }

      const user = await sbEnsureProfile({
        id: data.user.id,
        email: data.user.email ?? input.email,
        name: input.name,
      });
      await sbRecordConsent(user.id, 'terms_privacy', true);
      await sbRecordAudit({
        actorUserId: user.id,
        action: 'user.registered',
        resourceType: 'user',
        resourceId: user.id,
        outcome: 'success',
        metadata: { provider: 'supabase' },
      });

      return NextResponse.json({ user, provider: 'supabase' }, { status: 201 });
    }

    const db = await getDb();
    const user = await registerUser(db, body);
    await setSessionCookie(user);

    return NextResponse.json({ user, provider: 'local-postgres' }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'auth.register');
  }
}
