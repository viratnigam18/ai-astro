import 'server-only';
import { eq } from 'drizzle-orm';
import type { AppDatabase } from '@/db/client';
import { consentRecords, users } from '@/db/schema';
import { recordAuditEvent } from '@/modules/audit/service';
import { CURRENT_POLICY_VERSION } from '@/modules/consent/service';
import { hashPassword, verifyPassword } from './password';
import {
  LoginInputSchema,
  RegisterInputSchema,
  type LoginInput,
  type RegisterInput,
} from './schemas';
import type { SessionUser } from './session';

export class AuthServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: 400 | 401 | 409 = 400,
  ) {
    super(message);
    this.name = 'AuthServiceError';
  }
}

export async function registerUser(db: AppDatabase, rawInput: RegisterInput): Promise<SessionUser> {
  const input = RegisterInputSchema.parse(rawInput);

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1);

  if (existing) {
    throw new AuthServiceError('An account with this email already exists.', 409);
  }

  const passwordHash = await hashPassword(input.password);

  const createdUser = await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(users)
      .values({
        email: input.email,
        name: input.name,
        passwordHash,
        role: 'user',
      })
      .returning({
        id: users.id,
        email: users.email,
        name: users.name,
        role: users.role,
      });

    if (!inserted) {
      throw new Error('Failed to insert user record.');
    }

    await tx.insert(consentRecords).values({
      userId: inserted.id,
      purpose: 'terms_privacy',
      policyVersion: CURRENT_POLICY_VERSION,
      granted: true,
    });

    return inserted;
  });

  await recordAuditEvent(db, {
    actorUserId: createdUser.id,
    action: 'user.registered',
    resourceType: 'user',
    resourceId: createdUser.id,
    outcome: 'success',
    metadata: { policyVersion: CURRENT_POLICY_VERSION },
  });

  return createdUser;
}

export async function authenticateUser(
  db: AppDatabase,
  rawInput: LoginInput,
): Promise<SessionUser> {
  const input = LoginInputSchema.parse(rawInput);

  const [user] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      passwordHash: users.passwordHash,
    })
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1);

  if (!user) {
    await recordAuditEvent(db, {
      actorUserId: null,
      action: 'user.login_failed',
      resourceType: 'session',
      outcome: 'denied',
      metadata: { reason: 'unknown_account' },
    });
    throw new AuthServiceError('Invalid email or password.', 401);
  }

  const matches = await verifyPassword(input.password, user.passwordHash);
  if (!matches) {
    await recordAuditEvent(db, {
      actorUserId: user.id,
      action: 'user.login_failed',
      resourceType: 'session',
      outcome: 'denied',
      metadata: { reason: 'invalid_credentials' },
    });
    throw new AuthServiceError('Invalid email or password.', 401);
  }

  await recordAuditEvent(db, {
    actorUserId: user.id,
    action: 'user.logged_in',
    resourceType: 'session',
    resourceId: user.id,
    outcome: 'success',
  });

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}
