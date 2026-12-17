import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { handleApiError } from '@/lib/http';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { requireSessionUser } from '@/modules/auth/session';
import { transitionPaperOrderState } from '@/modules/paper-trading/service';
import { sbTransitionPaperOrderState } from '@/modules/supabase/paper-trading';

export async function POST(request: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const db = await getDb();
    const user = await requireSessionUser(db);
    const { orderId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const order = isSupabaseConfigured()
      ? await sbTransitionPaperOrderState(user.id, orderId, body)
      : await transitionPaperOrderState(db, user.id, orderId, body);
    return NextResponse.json({ order });
  } catch (error) {
    return handleApiError(error, 'paper.orders.transition');
  }
}
