import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createIsolatedTestDb, type AppDatabase } from '@/db/client';
import { registerUser } from '@/modules/auth/service';
import {
  getPaperPortfolioSummary,
  placeSimulatedPaperOrder,
  transitionPaperOrderState,
} from '@/modules/paper-trading/service';

describe('Phase 6 Integration — Simulated Paper Trading, Idempotency & Order Lifecycle', () => {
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

  it('prevents duplicate orders via idempotencyKey, updates simulated cash/positions, and exercises all order states', async () => {
    const user = await registerUser(db, {
      name: 'Vikram Paper',
      email: 'vikram_paper@example.com',
      password: 'PaperPassword123',
      acceptTermsAndPrivacy: true,
    });

    // 1. Negative test: unconfirmed order must be rejected by Zod schema
    await expect(
      placeSimulatedPaperOrder(db, user.id, {
        symbol: 'RELIANCE',
        side: 'BUY',
        orderType: 'MARKET',
        quantity: 10,
        idempotencyKey: 'idem-unconfirmed-1',
        userConfirmed: false as unknown as true,
      }),
    ).rejects.toThrow();

    // 2. Filled MARKET BUY + Duplicate idempotency prevention
    const first = await placeSimulatedPaperOrder(db, user.id, {
      symbol: 'RELIANCE',
      side: 'BUY',
      orderType: 'MARKET',
      quantity: 10,
      idempotencyKey: 'idem-buy-10',
      userConfirmed: true,
    });
    expect(first.order.status).toBe('filled');
    expect(first.duplicatePrevented).toBe(false);
    expect(first.trade?.quantity).toBe(10);

    const dup = await placeSimulatedPaperOrder(db, user.id, {
      symbol: 'RELIANCE',
      side: 'BUY',
      orderType: 'MARKET',
      quantity: 10,
      idempotencyKey: 'idem-buy-10',
      userConfirmed: true,
    });
    expect(dup.duplicatePrevented).toBe(true);
    expect(dup.order.id).toBe(first.order.id);

    // 3. Partially filled order -> then cancelled
    const partial = await placeSimulatedPaperOrder(db, user.id, {
      symbol: 'TCS',
      side: 'BUY',
      orderType: 'MARKET',
      quantity: 4,
      idempotencyKey: 'idem-partial-1',
      userConfirmed: true,
      simulatePartialFill: true,
    });
    expect(partial.order.status).toBe('partially_filled');
    expect(partial.order.filledQuantity).toBe(2);

    const cancelledPartial = await transitionPaperOrderState(db, user.id, partial.order.id, {
      action: 'cancel',
    });
    expect(cancelledPartial.status).toBe('cancelled');

    // 4. Resting non-marketable LIMIT order (accepted -> expired)
    const resting = await placeSimulatedPaperOrder(db, user.id, {
      symbol: 'INFY',
      side: 'BUY',
      orderType: 'LIMIT',
      quantity: 5,
      limitPriceInr: 100, // Well below market price -> resting accepted
      idempotencyKey: 'idem-limit-resting',
      userConfirmed: true,
    });
    expect(resting.order.status).toBe('accepted');

    const expired = await transitionPaperOrderState(db, user.id, resting.order.id, {
      action: 'expire',
    });
    expect(expired.status).toBe('expired');

    // 5. Negative tests: insufficient position to SELL and stale quote rejection
    const rejectedShort = await placeSimulatedPaperOrder(db, user.id, {
      symbol: 'SBIN',
      side: 'SELL',
      orderType: 'MARKET',
      quantity: 10,
      idempotencyKey: 'idem-sell-short',
      userConfirmed: true,
    });
    expect(rejectedShort.order.status).toBe('rejected');

    const rejectedStale = await placeSimulatedPaperOrder(db, user.id, {
      symbol: 'RELIANCE',
      side: 'BUY',
      orderType: 'MARKET',
      quantity: 1,
      idempotencyKey: 'idem-stale-buy',
      userConfirmed: true,
      simulateStaleFeed: true,
    });
    expect(rejectedStale.order.status).toBe('rejected');
    expect(rejectedStale.order.rejectionReason).toContain('exceeds threshold');

    const summary = await getPaperPortfolioSummary(db, user.id);
    expect(summary.account.cashBalanceInr).toBeLessThan(1000000);
    expect(summary.positions.find((p) => p.symbol === 'RELIANCE')?.quantity).toBe(10);
  });
});
