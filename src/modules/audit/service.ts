import 'server-only';
import { desc, eq } from 'drizzle-orm';
import type { AppDatabase } from '@/db/client';
import { auditEvents, type AuditEventRow } from '@/db/schema';
import { logger, redactSensitiveData } from '@/lib/logger';

export interface RecordAuditInput {
  actorUserId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  outcome: 'success' | 'denied' | 'error';
  metadata?: Record<string, unknown>;
}

/**
 * Persists a redacted audit event to PostgreSQL and mirrors it to structured logs.
 */
export async function recordAuditEvent(
  db: AppDatabase,
  input: RecordAuditInput,
): Promise<AuditEventRow> {
  const safeMetadata = (redactSensitiveData(input.metadata ?? {}) ?? {}) as Record<string, unknown>;

  const [created] = await db
    .insert(auditEvents)
    .values({
      actorUserId: input.actorUserId ?? null,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId ?? null,
      outcome: input.outcome,
      metadataJson: safeMetadata,
    })
    .returning();

  logger.info('audit_event', {
    action: input.action,
    resourceType: input.resourceType,
    outcome: input.outcome,
    actorUserId: input.actorUserId ?? null,
  });

  if (!created) {
    throw new Error('Failed to persist audit event.');
  }

  return created;
}

export async function listAuditEventsForUser(
  db: AppDatabase,
  userId: string,
  limit = 50,
): Promise<AuditEventRow[]> {
  return db
    .select()
    .from(auditEvents)
    .where(eq(auditEvents.actorUserId, userId))
    .orderBy(desc(auditEvents.createdAt))
    .limit(limit);
}
