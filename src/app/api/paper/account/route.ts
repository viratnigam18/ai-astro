import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { handleApiError } from '@/lib/http';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { requireSessionUser } from '@/modules/auth/session';
import { getPaperPortfolioSummary } from '@/modules/paper-trading/service';
import { sbGetPaperPortfolioSummary } from '@/modules/supabase/paper-trading';

export async function GET() {
  try {
    const db = await getDb();
    const user = await requireSessionUser(db);
    const summary = isSupabaseConfigured()
      ? await sbGetPaperPortfolioSummary(user.id)
      : await getPaperPortfolioSummary(db, user.id);
    return NextResponse.json(summary);
  } catch (error) {
    return handleApiError(error, 'paper.account.get');
  }
}
