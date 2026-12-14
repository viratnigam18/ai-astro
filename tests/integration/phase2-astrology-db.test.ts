import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createIsolatedTestDb, type AppDatabase } from '@/db/client';
import { calculateAndPersistChart, listUserCalculations } from '@/modules/astrology/service';
import { registerUser } from '@/modules/auth/service';
import { recordConsentDecision } from '@/modules/consent/service';
import { evaluateAndRecordMuhurta } from '@/modules/muhurta/service';
import { upsertBirthProfileForUser } from '@/modules/privacy/service';

describe('Phase 2 Integration — Persisted Astrology Calculations & Muhurta RuleSets', () => {
  let db: AppDatabase;
  let closeDb: () => Promise<void>;

  beforeAll(async () => {
    const testDb = await createIsolatedTestDb();
    db = testDb.db;
    closeDb = testDb.close;
  });

  afterAll(async () => {
    await closeDb();
  });

  it('persists deterministic astrology calculation snapshots and seeds Muhurta rule versions', async () => {
    const user = await registerUser(db, {
      name: 'Kavya Astro',
      email: 'kavya@example.com',
      password: 'AstroPassword123',
      acceptTermsAndPrivacy: true,
    });

    await recordConsentDecision(db, user.id, 'birth_data_processing', true);
    await upsertBirthProfileForUser(db, user.id, {
      birthDate: '1995-03-21',
      timeCertainty: 'exact',
      birthTime: '06:15',
      birthPlace: 'Bengaluru, Karnataka, India',
      latitude: 12.9716,
      longitude: 77.5946,
      timezone: 'Asia/Kolkata',
      timezoneConfirmed: true,
    });

    const { record, result } = await calculateAndPersistChart(db, user.id, {
      zodiacType: 'sidereal',
      ayanamsa: 'lahiri',
      houseSystem: 'whole_sign',
      nodeType: 'true',
    });

    expect(record.engineName).toBe('MockAstrologyProvider');
    expect(result.isMock).toBe(true);
    expect(result.planets).toHaveLength(9);

    const history = await listUserCalculations(db, user.id);
    expect(history).toHaveLength(1);
    expect(history[0]?.inputSnapshotHash).toBe(result.inputSnapshotHash);

    const muhurta = await evaluateAndRecordMuhurta(db, {
      date: '2026-12-10',
      latitude: 12.9716,
      longitude: 77.5946,
      timezone: 'Asia/Kolkata',
      ruleSetVersion: 'v1.1.0-extended-choghadiya',
    });
    expect(muhurta.windows.length).toBeGreaterThanOrEqual(5);
  });
});
