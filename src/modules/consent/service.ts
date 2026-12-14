import 'server-only';
import { desc, eq } from 'drizzle-orm';
import type { AppDatabase } from '@/db/client';
import { consentRecords, type ConsentRecordRow } from '@/db/schema';
import { recordAuditEvent } from '@/modules/audit/service';

export const CURRENT_POLICY_VERSION = '2026-12-v1';

export type ConsentPurpose = 'terms_privacy' | 'birth_data_processing' | 'educational_analytics';

export const CONSENT_PURPOSE_DETAILS: Record<
  ConsentPurpose,
  { title: string; description: string; requiredForBirthProfile: boolean }
> = {
  terms_privacy: {
    title: 'Scope Notice & Privacy Policy',
    description:
      'Confirms understanding that AstroTrade is an educational/simulated prototype, not an investment adviser, research analyst, or broker.',
    requiredForBirthProfile: true,
  },
  birth_data_processing: {
    title: 'Birth Details Processing (DPDP Consent)',
    description:
      'Permits storing and processing your birth date, local birth time, birthplace, and coordinates solely for Vedic chart calculation.',
    requiredForBirthProfile: true,
  },
  educational_analytics: {
    title: 'Educational Dashboard Preferences',
    description:
      'Permits saving your selected chart conventions and synthetic market watchlist views.',
    requiredForBirthProfile: false,
  },
};

export async function recordConsentDecision(
  db: AppDatabase,
  userId: string,
  purpose: ConsentPurpose,
  granted: boolean,
): Promise<ConsentRecordRow> {
  const now = new Date();
  const [record] = await db
    .insert(consentRecords)
    .values({
      userId,
      purpose,
      policyVersion: CURRENT_POLICY_VERSION,
      granted,
      grantedAt: now,
      withdrawnAt: granted ? null : now,
    })
    .returning();

  if (!record) {
    throw new Error('Failed to record consent decision.');
  }

  await recordAuditEvent(db, {
    actorUserId: userId,
    action: granted ? 'consent.granted' : 'consent.withdrawn',
    resourceType: 'consent_record',
    resourceId: record.id,
    outcome: 'success',
    metadata: {
      purpose,
      policyVersion: CURRENT_POLICY_VERSION,
      granted,
    },
  });

  return record;
}

export async function getConsentHistoryForUser(
  db: AppDatabase,
  userId: string,
): Promise<ConsentRecordRow[]> {
  return db
    .select()
    .from(consentRecords)
    .where(eq(consentRecords.userId, userId))
    .orderBy(desc(consentRecords.createdAt));
}

export async function getLatestConsentsForUser(
  db: AppDatabase,
  userId: string,
): Promise<Record<ConsentPurpose, ConsentRecordRow | null>> {
  const rows = await getConsentHistoryForUser(db, userId);
  const latest: Record<ConsentPurpose, ConsentRecordRow | null> = {
    terms_privacy: null,
    birth_data_processing: null,
    educational_analytics: null,
  };

  for (const row of rows) {
    if (!latest[row.purpose]) {
      latest[row.purpose] = row;
    }
  }

  return latest;
}

export async function hasActiveConsent(
  db: AppDatabase,
  userId: string,
  purpose: ConsentPurpose,
): Promise<boolean> {
  const latest = await getLatestConsentsForUser(db, userId);
  return Boolean(latest[purpose]?.granted);
}
