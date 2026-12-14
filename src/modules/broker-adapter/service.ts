import 'server-only';
import { eq } from 'drizzle-orm';
import type { AppDatabase } from '@/db/client';
import { brokerConnections, type BrokerConnectionRow } from '@/db/schema';
import { getServerConfig } from '@/lib/env';
import { recordAuditEvent } from '@/modules/audit/service';
import { BrokerGuardError, CreateMockBrokerConnectionSchema, type BrokerAdapter } from './adapter';
import { MockBrokerAdapter } from './mock-adapter';

export function getBrokerAdapter(): BrokerAdapter {
  const config = getServerConfig();
  if (config.flags.liveBrokerEnabled) {
    throw new BrokerGuardError(
      'Live broker adapters cannot be activated without written broker/exchange sign-off.',
      403,
    );
  }
  return new MockBrokerAdapter();
}

/**
 * Hard backend kill-switch guard that rejects every live order execution request fail-closed
 * and writes an immutable audit event.
 */
export async function rejectLiveOrderRequest(
  db: AppDatabase,
  actorUserId: string | null,
  metadata: Record<string, unknown> = {},
): Promise<never> {
  await recordAuditEvent(db, {
    actorUserId,
    action: 'broker.live_order_blocked',
    resourceType: 'live_order',
    outcome: 'denied',
    metadata: {
      liveBrokerEnabled: getServerConfig().flags.liveBrokerEnabled,
      ...metadata,
    },
  });

  throw new BrokerGuardError(
    'Live trading and broker order placement are disabled (LIVE_BROKER_ENABLED=false). Use Paper Trading simulation instead.',
    403,
  );
}

export async function createMockBrokerConnection(
  db: AppDatabase,
  userId: string,
  rawInput: unknown,
): Promise<BrokerConnectionRow> {
  // Reject unknown/credential fields fail-closed via .strict()
  const parsed = CreateMockBrokerConnectionSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new BrokerGuardError(
      'Invalid mock broker connection payload. Passwords, OTPs, TOTP secrets, and live keys are strictly forbidden.',
      400,
    );
  }

  const [created] = await db
    .insert(brokerConnections)
    .values({
      userId,
      brokerCode: parsed.data.brokerCode,
      mode: 'mock',
      status: 'mock_linked',
      scopesJson: parsed.data.scopes,
    })
    .returning();

  await recordAuditEvent(db, {
    actorUserId: userId,
    action: 'broker.mock_connection_created',
    resourceType: 'broker_connection',
    resourceId: created?.id ?? null,
    outcome: 'success',
    metadata: { brokerCode: parsed.data.brokerCode, mode: 'mock' },
  });

  return created!;
}

export async function listUserBrokerConnections(
  db: AppDatabase,
  userId: string,
): Promise<BrokerConnectionRow[]> {
  return db.select().from(brokerConnections).where(eq(brokerConnections.userId, userId));
}
