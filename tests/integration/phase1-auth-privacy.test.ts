import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { createIsolatedTestDb, type AppDatabase } from '@/db/client';
import { auditEvents, birthProfiles, consentRecords, users } from '@/db/schema';
import { authenticateUser, registerUser, AuthServiceError } from '@/modules/auth/service';
import { signSessionToken, verifySessionToken } from '@/modules/auth/session';
import { recordConsentDecision } from '@/modules/consent/service';
import {
  deleteUserAccountPermanently,
  exportUserDataBundle,
  getBirthProfileForUser,
  PrivacyServiceError,
  upsertBirthProfileForUser,
} from '@/modules/privacy/service';

describe('Phase 1 Integration — Auth, Consent, Birth Profile & Privacy Workflows', () => {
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

  it('registers user with hashed password, signs JWT session, and enforces duplicate email check', async () => {
    const created = await registerUser(db, {
      name: 'Aarav Test',
      email: 'aarav@example.com',
      password: 'StrongPassword123',
      acceptTermsAndPrivacy: true,
    });

    expect(created.email).toBe('aarav@example.com');
    expect(created.role).toBe('user');

    const [row] = await db.select().from(users).where(eq(users.id, created.id)).limit(1);
    expect(row?.passwordHash).not.toBe('StrongPassword123');
    expect(row?.passwordHash.startsWith('$2')).toBe(true);

    const token = await signSessionToken(created);
    const verified = await verifySessionToken(token);
    expect(verified?.id).toBe(created.id);

    await expect(
      registerUser(db, {
        name: 'Duplicate',
        email: 'aarav@example.com',
        password: 'StrongPassword123',
        acceptTermsAndPrivacy: true,
      }),
    ).rejects.toBeInstanceOf(AuthServiceError);
  });

  it('authenticates valid credentials and rejects wrong passwords', async () => {
    const authUser = await authenticateUser(db, {
      email: 'aarav@example.com',
      password: 'StrongPassword123',
    });
    expect(authUser.email).toBe('aarav@example.com');

    await expect(
      authenticateUser(db, {
        email: 'aarav@example.com',
        password: 'WrongPassword',
      }),
    ).rejects.toBeInstanceOf(AuthServiceError);
  });

  it('blocks saving birth profile without consent, then allows save, export, and permanent deletion', async () => {
    const user = await registerUser(db, {
      name: 'Meera Privacy',
      email: 'meera@example.com',
      password: 'SecurePassword99',
      acceptTermsAndPrivacy: true,
    });

    // Negative test: missing birth_data_processing consent must fail closed with 403
    await expect(
      upsertBirthProfileForUser(db, user.id, {
        birthDate: '1992-11-08',
        timeCertainty: 'exact',
        birthTime: '06:30',
        birthPlace: 'New Delhi, India',
        latitude: 28.6139,
        longitude: 77.209,
        timezone: 'Asia/Kolkata',
        timezoneConfirmed: true,
      }),
    ).rejects.toBeInstanceOf(PrivacyServiceError);

    // Grant birth data consent and save profile
    await recordConsentDecision(db, user.id, 'birth_data_processing', true);

    const saved = await upsertBirthProfileForUser(db, user.id, {
      birthDate: '1992-11-08',
      timeCertainty: 'exact',
      birthTime: '06:30',
      birthPlace: 'New Delhi, India',
      latitude: 28.6139,
      longitude: 77.209,
      timezone: 'Asia/Kolkata',
      timezoneConfirmed: true,
      notes: 'Hospital record',
    });

    expect(saved.birthPlace).toBe('New Delhi, India');
    expect(saved.timezone).toBe('Asia/Kolkata');

    const fetched = await getBirthProfileForUser(db, user.id);
    expect(fetched?.id).toBe(saved.id);

    // Export JSON bundle
    const exported = await exportUserDataBundle(db, user.id);
    expect(exported.account.email).toBe('meera@example.com');
    expect(exported.birthProfile?.birthPlace).toBe('New Delhi, India');
    expect(exported.consentHistory.length).toBeGreaterThanOrEqual(2);
    expect(exported.auditEvents.length).toBeGreaterThanOrEqual(2);

    // Negative test: wrong password cannot delete account
    await expect(
      deleteUserAccountPermanently(db, user.id, {
        password: 'wrong',
        confirmationPhrase: 'DELETE MY ACCOUNT',
      }),
    ).rejects.toBeInstanceOf(PrivacyServiceError);

    // Permanent deletion
    await deleteUserAccountPermanently(db, user.id, {
      password: 'SecurePassword99',
      confirmationPhrase: 'DELETE MY ACCOUNT',
    });

    const [deletedUser] = await db.select().from(users).where(eq(users.id, user.id));
    const remainingBirth = await db
      .select()
      .from(birthProfiles)
      .where(eq(birthProfiles.userId, user.id));
    const remainingConsent = await db
      .select()
      .from(consentRecords)
      .where(eq(consentRecords.userId, user.id));
    const remainingUserAudits = await db
      .select()
      .from(auditEvents)
      .where(eq(auditEvents.actorUserId, user.id));

    expect(deletedUser).toBeUndefined();
    expect(remainingBirth).toHaveLength(0);
    expect(remainingConsent).toHaveLength(0);
    expect(remainingUserAudits).toHaveLength(0);
  });
});
