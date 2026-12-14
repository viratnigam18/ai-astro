import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { getServerConfig } from '@/lib/env';
import { handleApiError } from '@/lib/http';
import { requireRole } from '@/modules/auth/session';

export async function GET() {
  try {
    const db = await getDb();
    const config = getServerConfig();
    if (!config.flags.researchLabEnabled) {
      return NextResponse.json(
        {
          error: 'Research Lab is disabled by server configuration.',
          enabled: false,
          label: 'EXPERIMENTAL / DISABLED',
        },
        { status: 403 },
      );
    }

    await requireRole(db, ['admin', 'researcher']);
    return NextResponse.json({
      enabled: true,
      label: 'EXPERIMENTAL AND NOT VALIDATED',
    });
  } catch (error) {
    return handleApiError(error, 'research.status');
  }
}
