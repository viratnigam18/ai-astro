import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { handleApiError } from '@/lib/http';
import { calculateAndPersistChart } from '@/modules/astrology/service';
import { requireSessionUser } from '@/modules/auth/session';

export async function POST(request: Request) {
  try {
    const db = await getDb();
    const user = await requireSessionUser(db);
    const body = await request.json();
    const { record, result } = await calculateAndPersistChart(db, user.id, body);
    return NextResponse.json({ id: record.id, calculation: result }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'astrology.calculate');
  }
}
