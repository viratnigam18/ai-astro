import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { handleApiError } from '@/lib/http';
import { listUserCalculations } from '@/modules/astrology/service';
import { requireSessionUser } from '@/modules/auth/session';

export async function GET() {
  try {
    const db = await getDb();
    const user = await requireSessionUser(db);
    const history = await listUserCalculations(db, user.id);
    return NextResponse.json({ history });
  } catch (error) {
    return handleApiError(error, 'astrology.history');
  }
}
