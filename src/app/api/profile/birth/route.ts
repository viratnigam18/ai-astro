import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { handleApiError } from '@/lib/http';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { requireSessionUser } from '@/modules/auth/session';
import {
  deleteBirthProfileForUser,
  getBirthProfileForUser,
  upsertBirthProfileForUser,
} from '@/modules/privacy/service';
import {
  sbDeleteBirthProfile,
  sbGetBirthProfile,
  sbUpsertBirthProfile,
} from '@/modules/supabase/data';

export async function GET() {
  try {
    const db = await getDb();
    const user = await requireSessionUser(db);
    const profile = isSupabaseConfigured()
      ? await sbGetBirthProfile(user.id)
      : await getBirthProfileForUser(db, user.id);
    return NextResponse.json({ profile });
  } catch (error) {
    return handleApiError(error, 'profile.birth.get');
  }
}

export async function PUT(request: Request) {
  try {
    const db = await getDb();
    const user = await requireSessionUser(db);
    const body = await request.json();
    const profile = isSupabaseConfigured()
      ? await sbUpsertBirthProfile(user.id, body)
      : await upsertBirthProfileForUser(db, user.id, body);
    return NextResponse.json({ profile });
  } catch (error) {
    return handleApiError(error, 'profile.birth.put');
  }
}

export async function DELETE() {
  try {
    const db = await getDb();
    const user = await requireSessionUser(db);
    const deleted = isSupabaseConfigured()
      ? await sbDeleteBirthProfile(user.id)
      : await deleteBirthProfileForUser(db, user.id);
    return NextResponse.json({ deleted });
  } catch (error) {
    return handleApiError(error, 'profile.birth.delete');
  }
}
