import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { handleApiError } from '@/lib/http';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getSessionUser } from '@/modules/auth/session';
import { getLatestConsentsForUser } from '@/modules/consent/service';
import { sbGetLatestConsents } from '@/modules/supabase/data';

export async function GET() {
  try {
    const db = await getDb();
    const user = await getSessionUser(db);
    if (!user) {
      return NextResponse.json({ user: null }, { status: 401 });
    }
    const consents = isSupabaseConfigured()
      ? await sbGetLatestConsents(user.id)
      : await getLatestConsentsForUser(db, user.id);
    return NextResponse.json({
      user,
      consents,
      provider: isSupabaseConfigured() ? 'supabase' : 'local-postgres',
    });
  } catch (error) {
    return handleApiError(error, 'auth.me');
  }
}
