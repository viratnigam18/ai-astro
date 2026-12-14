import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { handleApiError } from '@/lib/http';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { requireSessionUser } from '@/modules/auth/session';
import {
  getConsentHistoryForUser,
  getLatestConsentsForUser,
  recordConsentDecision,
} from '@/modules/consent/service';
import {
  sbGetConsentHistory,
  sbGetLatestConsents,
  sbRecordConsent,
} from '@/modules/supabase/data';

const UpdateConsentSchema = z.object({
  purpose: z.enum(['terms_privacy', 'birth_data_processing', 'educational_analytics']),
  granted: z.boolean(),
});

export async function GET() {
  try {
    const db = await getDb();
    const user = await requireSessionUser(db);
    if (isSupabaseConfigured()) {
      const [latest, history] = await Promise.all([
        sbGetLatestConsents(user.id),
        sbGetConsentHistory(user.id),
      ]);
      return NextResponse.json({ latest, history });
    }
    const [latest, history] = await Promise.all([
      getLatestConsentsForUser(db, user.id),
      getConsentHistoryForUser(db, user.id),
    ]);
    return NextResponse.json({ latest, history });
  } catch (error) {
    return handleApiError(error, 'privacy.consent.get');
  }
}

export async function POST(request: Request) {
  try {
    const db = await getDb();
    const user = await requireSessionUser(db);
    const body = await request.json();
    const parsed = UpdateConsentSchema.parse(body);

    if (isSupabaseConfigured()) {
      const record = await sbRecordConsent(user.id, parsed.purpose, parsed.granted);
      const [latest, history] = await Promise.all([
        sbGetLatestConsents(user.id),
        sbGetConsentHistory(user.id),
      ]);
      return NextResponse.json({ record, latest, history }, { status: 201 });
    }

    const record = await recordConsentDecision(db, user.id, parsed.purpose, parsed.granted);
    const [latest, history] = await Promise.all([
      getLatestConsentsForUser(db, user.id),
      getConsentHistoryForUser(db, user.id),
    ]);
    return NextResponse.json({ record, latest, history }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'privacy.consent.post');
  }
}
