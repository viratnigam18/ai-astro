import { sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { getServerConfig } from '@/lib/env';
import { handleApiError } from '@/lib/http';
import { isSupabaseConfigured } from '@/lib/supabase/config';

export async function GET() {
  try {
    const db = await getDb();
    await db.execute(sql`SELECT 1`);
    const config = getServerConfig();

    return NextResponse.json({
      status: 'ok',
      phase: 'phase-1-mvp-foundation',
      database: 'connected',
      authBackend: isSupabaseConfigured() ? 'supabase' : 'local-postgres',
      notLiveBrokerNotice: 'Not a broker / not live trading. Simulated data only.',
      flags: config.flags,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return handleApiError(error, 'health');
  }
}
