import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { handleApiError } from '@/lib/http';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { recordAuditEvent } from '@/modules/audit/service';
import { clearSessionCookie, getSessionUser } from '@/modules/auth/session';
import { sbRecordAudit } from '@/modules/supabase/data';

export async function POST() {
  try {
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        await sbRecordAudit({
          actorUserId: user.id,
          action: 'user.logged_out',
          resourceType: 'session',
          resourceId: user.id,
          outcome: 'success',
          metadata: { provider: 'supabase' },
        });
      }
      await supabase.auth.signOut();
      await clearSessionCookie();
      return NextResponse.json({ ok: true });
    }

    const db = await getDb();
    const user = await getSessionUser(db);
    if (user) {
      await recordAuditEvent(db, {
        actorUserId: user.id,
        action: 'user.logged_out',
        resourceType: 'session',
        resourceId: user.id,
        outcome: 'success',
      });
    }
    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, 'auth.logout');
  }
}
