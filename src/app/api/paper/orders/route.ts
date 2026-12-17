import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { handleApiError } from '@/lib/http';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { requireSessionUser } from '@/modules/auth/session';
import { placeSimulatedPaperOrder } from '@/modules/paper-trading/service';
import { sbPlaceSimulatedPaperOrder } from '@/modules/supabase/paper-trading';

export async function POST(request: Request) {
  try {
    const db = await getDb();
    const user = await requireSessionUser(db);
    const body = await request.json();
    const result = isSupabaseConfigured()
      ? await sbPlaceSimulatedPaperOrder(user.id, body)
      : await placeSimulatedPaperOrder(db, user.id, body);
    return NextResponse.json(result, { status: result.duplicatePrevented ? 200 : 201 });
  } catch (error) {
    return handleApiError(error, 'paper.orders.post');
  }
}
