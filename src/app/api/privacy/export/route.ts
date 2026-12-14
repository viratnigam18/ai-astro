import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { handleApiError } from '@/lib/http';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { requireSessionUser } from '@/modules/auth/session';
import { exportUserDataBundle } from '@/modules/privacy/service';
import { sbExportUserData } from '@/modules/supabase/data';

export async function GET() {
  try {
    const db = await getDb();
    const user = await requireSessionUser(db);
    const bundle = isSupabaseConfigured()
      ? await sbExportUserData(user.id)
      : await exportUserDataBundle(db, user.id);

    return new NextResponse(JSON.stringify(bundle, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': 'attachment; filename="astrotrade-data-export.json"',
      },
    });
  } catch (error) {
    return handleApiError(error, 'privacy.export');
  }
}
