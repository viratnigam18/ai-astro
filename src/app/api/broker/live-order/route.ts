import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { handleApiError } from '@/lib/http';
import { getSessionUser } from '@/modules/auth/session';
import { rejectLiveOrderRequest } from '@/modules/broker-adapter/service';

export async function POST(request: Request) {
  try {
    const db = await getDb();
    const user = await getSessionUser(db);
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    return await rejectLiveOrderRequest(db, user?.id ?? null, {
      attemptedSymbol: typeof body.symbol === 'string' ? body.symbol : 'unknown',
    });
  } catch (error) {
    return handleApiError(error, 'broker.live_order.blocked');
  }
}
