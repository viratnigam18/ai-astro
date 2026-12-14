import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { handleApiError } from '@/lib/http';
import { requireSessionUser } from '@/modules/auth/session';
import { transitionPaperOrderState } from '@/modules/paper-trading/service';

export async function POST(request: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const db = await getDb();
    const user = await requireSessionUser(db);
    const { orderId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const order = await transitionPaperOrderState(db, user.id, orderId, body);
    return NextResponse.json({ order });
  } catch (error) {
    return handleApiError(error, 'paper.orders.transition');
  }
}
