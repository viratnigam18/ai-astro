import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { handleApiError } from '@/lib/http';
import { clearSessionCookie, requireSessionUser } from '@/modules/auth/session';
import { deleteUserAccountPermanently } from '@/modules/privacy/service';

export async function DELETE(request: Request) {
  try {
    const db = await getDb();
    const user = await requireSessionUser(db);
    const body = await request.json();
    await deleteUserAccountPermanently(db, user.id, body);
    await clearSessionCookie();
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleApiError(error, 'privacy.account.delete');
  }
}
