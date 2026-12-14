import 'server-only';
import { desc, eq } from 'drizzle-orm';
import type { AppDatabase } from '@/db/client';
import { astrologyCalculations, type AstrologyCalculationRow } from '@/db/schema';
import { getServerConfig } from '@/lib/env';
import { recordAuditEvent } from '@/modules/audit/service';
import { hasActiveConsent } from '@/modules/consent/service';
import { getBirthProfileForUser } from '@/modules/privacy/service';
import { MockAstrologyProvider } from './mock-provider';
import type { AstrologyProvider } from './provider';
import {
  AstrologySettingsSchema,
  type AstrologyCalculationResult,
  type AstrologySettings,
} from './schemas';

export class AstrologyServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: 400 | 403 | 404 = 400,
  ) {
    super(message);
    this.name = 'AstrologyServiceError';
  }
}

/**
 * Selects the configured AstrologyProvider.
 * Real ephemeris engines remain blocked until REAL_EPHEMERIS_ENABLED and licensing sign-off.
 */
export function getAstrologyProvider(): AstrologyProvider {
  const config = getServerConfig();
  if (config.flags.realEphemerisEnabled) {
    throw new AstrologyServiceError(
      'Real ephemeris provider is disabled pending commercial/AGPL licence review.',
      403,
    );
  }
  return new MockAstrologyProvider();
}

export async function calculateAndPersistChart(
  db: AppDatabase,
  userId: string,
  rawSettings: Partial<AstrologySettings>,
): Promise<{ record: AstrologyCalculationRow; result: AstrologyCalculationResult }> {
  const settings = AstrologySettingsSchema.parse(rawSettings);

  const hasConsent = await hasActiveConsent(db, userId, 'birth_data_processing');
  if (!hasConsent) {
    throw new AstrologyServiceError(
      'Birth data processing consent is required before generating calculations.',
      403,
    );
  }

  const birthProfile = await getBirthProfileForUser(db, userId);
  if (!birthProfile) {
    throw new AstrologyServiceError(
      'Save your birth profile before running an astrology calculation.',
      404,
    );
  }

  const provider = getAstrologyProvider();
  const result = await provider.calculate(
    {
      birthDate: birthProfile.birthDate,
      birthTime: birthProfile.birthTime,
      timeCertainty: birthProfile.timeCertainty,
      birthPlace: birthProfile.birthPlace,
      latitude: birthProfile.latitude,
      longitude: birthProfile.longitude,
      timezone: birthProfile.timezone,
    },
    settings,
  );

  const [record] = await db
    .insert(astrologyCalculations)
    .values({
      userId,
      birthProfileId: birthProfile.id,
      engineName: result.engineName,
      engineVersion: result.engineVersion,
      settingsJson: result.settings as unknown as Record<string, unknown>,
      inputSnapshotHash: result.inputSnapshotHash,
      outputJson: result as unknown as Record<string, unknown>,
      warningsJson: result.warnings,
    })
    .returning();

  if (!record) {
    throw new Error('Failed to persist astrology calculation.');
  }

  await recordAuditEvent(db, {
    actorUserId: userId,
    action: 'astrology.calculated',
    resourceType: 'astrology_calculation',
    resourceId: record.id,
    outcome: 'success',
    metadata: {
      engineName: result.engineName,
      engineVersion: result.engineVersion,
      ayanamsa: settings.ayanamsa,
      houseSystem: settings.houseSystem,
      nodeType: settings.nodeType,
      isMock: result.isMock,
    },
  });

  return { record, result };
}

export async function listUserCalculations(
  db: AppDatabase,
  userId: string,
  limit = 15,
): Promise<AstrologyCalculationRow[]> {
  return db
    .select()
    .from(astrologyCalculations)
    .where(eq(astrologyCalculations.userId, userId))
    .orderBy(desc(astrologyCalculations.calculatedAt))
    .limit(limit);
}
