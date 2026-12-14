import 'server-only';
import { eq } from 'drizzle-orm';
import type { AppDatabase } from '@/db/client';
import {
  auditEvents,
  birthProfiles,
  consentRecords,
  users,
  type BirthProfileRow,
} from '@/db/schema';
import { listAuditEventsForUser, recordAuditEvent } from '@/modules/audit/service';
import { verifyPassword } from '@/modules/auth/password';
import { hasActiveConsent, recordConsentDecision } from '@/modules/consent/service';
import {
  BirthProfileInputSchema,
  DeleteAccountInputSchema,
  type BirthProfileInput,
  type DeleteAccountInput,
} from './schemas';

export class PrivacyServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: 400 | 401 | 403 = 400,
  ) {
    super(message);
    this.name = 'PrivacyServiceError';
  }
}

export async function getBirthProfileForUser(
  db: AppDatabase,
  userId: string,
): Promise<BirthProfileRow | null> {
  const [profile] = await db
    .select()
    .from(birthProfiles)
    .where(eq(birthProfiles.userId, userId))
    .limit(1);

  return profile ?? null;
}

export async function upsertBirthProfileForUser(
  db: AppDatabase,
  userId: string,
  rawInput: BirthProfileInput,
): Promise<BirthProfileRow> {
  const input = BirthProfileInputSchema.parse(rawInput);

  if (input.grantBirthDataConsent) {
    await recordConsentDecision(db, userId, 'birth_data_processing', true);
  }

  const hasConsent = await hasActiveConsent(db, userId, 'birth_data_processing');
  if (!hasConsent) {
    await recordAuditEvent(db, {
      actorUserId: userId,
      action: 'birth_profile.upsert_blocked',
      resourceType: 'birth_profile',
      outcome: 'denied',
      metadata: { reason: 'missing_birth_data_consent' },
    });
    throw new PrivacyServiceError(
      'Active consent for birth data processing is required before saving birth details.',
      403,
    );
  }

  const normalizedBirthTime = input.timeCertainty === 'unknown' ? null : (input.birthTime ?? null);
  const now = new Date();

  const existing = await getBirthProfileForUser(db, userId);

  let saved: BirthProfileRow | undefined;
  if (existing) {
    const [updated] = await db
      .update(birthProfiles)
      .set({
        birthDate: input.birthDate,
        birthTime: normalizedBirthTime,
        timeCertainty: input.timeCertainty,
        birthPlace: input.birthPlace,
        latitude: input.latitude,
        longitude: input.longitude,
        timezone: input.timezone,
        timezoneConfirmed: input.timezoneConfirmed,
        notes: input.notes ?? null,
        updatedAt: now,
      })
      .where(eq(birthProfiles.userId, userId))
      .returning();
    saved = updated;
  } else {
    const [inserted] = await db
      .insert(birthProfiles)
      .values({
        userId,
        birthDate: input.birthDate,
        birthTime: normalizedBirthTime,
        timeCertainty: input.timeCertainty,
        birthPlace: input.birthPlace,
        latitude: input.latitude,
        longitude: input.longitude,
        timezone: input.timezone,
        timezoneConfirmed: input.timezoneConfirmed,
        notes: input.notes ?? null,
      })
      .returning();
    saved = inserted;
  }

  if (!saved) {
    throw new Error('Failed to save birth profile.');
  }

  await recordAuditEvent(db, {
    actorUserId: userId,
    action: existing ? 'birth_profile.updated' : 'birth_profile.created',
    resourceType: 'birth_profile',
    resourceId: saved.id,
    outcome: 'success',
    metadata: {
      timeCertainty: saved.timeCertainty,
      timezone: saved.timezone,
      timezoneConfirmed: saved.timezoneConfirmed,
    },
  });

  return saved;
}

export async function deleteBirthProfileForUser(db: AppDatabase, userId: string): Promise<boolean> {
  const deleted = await db
    .delete(birthProfiles)
    .where(eq(birthProfiles.userId, userId))
    .returning({ id: birthProfiles.id });

  await recordAuditEvent(db, {
    actorUserId: userId,
    action: 'birth_profile.deleted',
    resourceType: 'birth_profile',
    resourceId: deleted[0]?.id ?? null,
    outcome: 'success',
  });

  return deleted.length > 0;
}

export async function exportUserDataBundle(db: AppDatabase, userId: string) {
  const [userRow] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!userRow) {
    throw new PrivacyServiceError('User account not found.', 400);
  }

  const [birthProfile, consents, audits] = await Promise.all([
    getBirthProfileForUser(db, userId),
    db.select().from(consentRecords).where(eq(consentRecords.userId, userId)),
    listAuditEventsForUser(db, userId, 100),
  ]);

  await recordAuditEvent(db, {
    actorUserId: userId,
    action: 'privacy.data_exported',
    resourceType: 'user',
    resourceId: userId,
    outcome: 'success',
  });

  return {
    exportedAt: new Date().toISOString(),
    exportFormatVersion: '1.0',
    notice:
      'Contains your account profile, consent history, birth profile (if saved), and redacted security audit events.',
    account: userRow,
    birthProfile,
    consentHistory: consents,
    auditEvents: audits,
  };
}

export async function deleteUserAccountPermanently(
  db: AppDatabase,
  userId: string,
  rawInput: DeleteAccountInput,
): Promise<void> {
  const input = DeleteAccountInputSchema.parse(rawInput);

  const [user] = await db
    .select({ id: users.id, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    throw new PrivacyServiceError('Account not found.', 400);
  }

  const validPassword = await verifyPassword(input.password, user.passwordHash);
  if (!validPassword) {
    await recordAuditEvent(db, {
      actorUserId: userId,
      action: 'privacy.account_deletion_denied',
      resourceType: 'user',
      resourceId: userId,
      outcome: 'denied',
      metadata: { reason: 'invalid_password' },
    });
    throw new PrivacyServiceError('Incorrect password provided.', 401);
  }

  await db.transaction(async (tx) => {
    // Disassociate prior audit events from the deleted user UUID before deleting user
    await tx
      .update(auditEvents)
      .set({ actorUserId: null })
      .where(eq(auditEvents.actorUserId, userId));

    await tx.delete(users).where(eq(users.id, userId));

    await tx.insert(auditEvents).values({
      actorUserId: null,
      action: 'privacy.account_deleted',
      resourceType: 'user',
      resourceId: null,
      outcome: 'success',
      metadataJson: { purgedByUserRequest: true },
    });
  });
}
