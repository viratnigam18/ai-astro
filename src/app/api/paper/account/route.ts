import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { handleApiError } from '@/lib/http';
import { requireSessionUser } from '@/modules/auth/session';
import { getPaperPortfolioSummary } from '@/modules/paper-trading/service';

export async function GET() {
  try {
    const db = await getDb();
    const user = await requireSessionUser(db);
    const summary = await getPaperPortfolioSummary(db, user.id);
    return NextResponse.json(summary);
  } catch (error) {
    return handleApiError(error, 'paper.account.get');
  }
}
