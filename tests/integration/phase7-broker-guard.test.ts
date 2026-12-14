import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { createIsolatedTestDb, type AppDatabase } from '@/db/client';
import { auditEvents } from '@/db/schema';
import { registerUser } from '@/modules/auth/service';
import { BrokerGuardError } from '@/modules/broker-adapter/adapter';
import { MockBrokerAdapter } from '@/modules/broker-adapter/mock-adapter';
import {
  createMockBrokerConnection,
  getBrokerAdapter,
  rejectLiveOrderRequest,
} from '@/modules/broker-adapter/service';

describe('Phase 7 & 8 Security — Broker Fail-Closed Guard & Credential Prohibition', () => {
  let db: AppDatabase;
  let closeDb: () => Promise<void>;

  beforeAll(async () => {
    const testDb = await createIsolatedTestDb();
    db = testDb.db;
    closeDb = testDb.close;
  });

  afterAll(async () => {
    delete process.env.LIVE_BROKER_ENABLED;
    await closeDb();
  });

  it('always fails closed on live order placement even if LIVE_BROKER_ENABLED env is forced true', async () => {
    process.env.LIVE_BROKER_ENABLED = 'true';

    const adapter = getBrokerAdapter();
    expect(adapter).toBeInstanceOf(MockBrokerAdapter);
    expect(adapter.getCapabilities().liveOrderExecutionSupported).toBe(false);
    await expect(adapter.placeLiveOrder()).rejects.toBeInstanceOf(BrokerGuardError);

    const user = await registerUser(db, {
      name: 'Safety Tester',
      email: 'safety_broker@example.com',
      password: 'SafetyPassword123',
      acceptTermsAndPrivacy: true,
    });

    await expect(
      rejectLiveOrderRequest(db, user.id, { attemptedSymbol: 'RELIANCE' }),
    ).rejects.toBeInstanceOf(BrokerGuardError);

    const events = await db.select().from(auditEvents).where(eq(auditEvents.actorUserId, user.id));
    expect(
      events.some((e) => e.action === 'broker.live_order_blocked' && e.outcome === 'denied'),
    ).toBe(true);
  });

  it('forbids storing password, otp, totp, or apiSecret on mock broker connections', async () => {
    const user = await registerUser(db, {
      name: 'Conn Tester',
      email: 'conn_broker@example.com',
      password: 'SafetyPassword123',
      acceptTermsAndPrivacy: true,
    });

    await expect(
      createMockBrokerConnection(db, user.id, {
        brokerCode: 'mock-sandbox-india',
        password: 'never-allow-passwords',
      }),
    ).rejects.toBeInstanceOf(BrokerGuardError);

    await expect(
      createMockBrokerConnection(db, user.id, {
        brokerCode: 'mock-sandbox-india',
        totp: '123456',
      }),
    ).rejects.toBeInstanceOf(BrokerGuardError);

    const validConn = await createMockBrokerConnection(db, user.id, {
      brokerCode: 'mock-sandbox-india',
      scopes: ['mock:read_only'],
    });
    expect(validConn.mode).toBe('mock');
  });
});
