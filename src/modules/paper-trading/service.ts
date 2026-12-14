import 'server-only';
import { and, desc, eq } from 'drizzle-orm';
import type { AppDatabase } from '@/db/client';
import {
  paperAccounts,
  paperOrders,
  paperPositions,
  paperTrades,
  type PaperAccountRow,
  type PaperOrderRow,
  type PaperPositionRow,
  type PaperTradeRow,
} from '@/db/schema';
import { recordAuditEvent } from '@/modules/audit/service';
import { getMarketDataProvider } from '@/modules/market-data/service';
import {
  CancelOrExpirePaperOrderSchema,
  PlacePaperOrderSchema,
  type PlacePaperOrderInput,
} from './schemas';

export class PaperTradingError extends Error {
  constructor(
    message: string,
    public readonly statusCode: 400 | 404 | 409 = 400,
  ) {
    super(message);
    this.name = 'PaperTradingError';
  }
}

export const ESTIMATED_SLIPPAGE_BPS = 5;
export const ESTIMATED_FEE_RATE = 0.0005;
export const ESTIMATED_MIN_FEE_INR = 20;
export const ESTIMATED_CHARGES_NOTE =
  'ESTIMATE ONLY: 5 bps simulated slippage + 0.05% (min INR 20) simulated fee/tax estimate. PAPER / SIMULATED — zero real money or broker execution.';

function round2(n: number): number {
  return Number(n.toFixed(2));
}

export async function getOrCreatePaperAccount(
  db: AppDatabase,
  userId: string,
): Promise<PaperAccountRow> {
  const [existing] = await db
    .select()
    .from(paperAccounts)
    .where(eq(paperAccounts.userId, userId))
    .limit(1);

  if (existing) {
    return existing;
  }

  const [created] = await db
    .insert(paperAccounts)
    .values({
      userId,
      cashBalanceInr: 1000000,
      currency: 'INR',
    })
    .returning();

  if (!created) {
    throw new Error('Failed to initialize simulated paper account.');
  }
  return created;
}

export async function getPaperPortfolioSummary(
  db: AppDatabase,
  userId: string,
): Promise<{
  account: PaperAccountRow;
  positions: PaperPositionRow[];
  orders: PaperOrderRow[];
  trades: PaperTradeRow[];
  statusLabel: string;
}> {
  const account = await getOrCreatePaperAccount(db, userId);
  const [positions, orders, trades] = await Promise.all([
    db.select().from(paperPositions).where(eq(paperPositions.accountId, account.id)),
    db
      .select()
      .from(paperOrders)
      .where(eq(paperOrders.accountId, account.id))
      .orderBy(desc(paperOrders.createdAt))
      .limit(30),
    db
      .select()
      .from(paperTrades)
      .where(eq(paperTrades.accountId, account.id))
      .orderBy(desc(paperTrades.executedAt))
      .limit(30),
  ]);

  return {
    account,
    positions,
    orders,
    trades,
    statusLabel: 'PAPER / SIMULATED — NOT LIVE TRADING',
  };
}

export async function placeSimulatedPaperOrder(
  db: AppDatabase,
  userId: string,
  rawInput: PlacePaperOrderInput,
): Promise<{ order: PaperOrderRow; trade: PaperTradeRow | null; duplicatePrevented: boolean }> {
  const input = PlacePaperOrderSchema.parse(rawInput);
  const account = await getOrCreatePaperAccount(db, userId);

  // Duplicate-order prevention via idempotency key
  const [existingOrder] = await db
    .select()
    .from(paperOrders)
    .where(
      and(
        eq(paperOrders.accountId, account.id),
        eq(paperOrders.idempotencyKey, input.idempotencyKey),
      ),
    )
    .limit(1);

  if (existingOrder) {
    return { order: existingOrder, trade: null, duplicatePrevented: true };
  }

  const marketProvider = getMarketDataProvider();
  const quote = await marketProvider.getQuote(input.symbol, {
    simulateStale: input.simulateStaleFeed,
  });

  // Always check stale quote fail-closed
  if (quote.isStale) {
    const [rejectedOrder] = await db
      .insert(paperOrders)
      .values({
        accountId: account.id,
        userId,
        idempotencyKey: input.idempotencyKey,
        instrumentId: quote.instrumentId,
        symbol: quote.symbol,
        side: input.side,
        orderType: input.orderType,
        quantity: input.quantity,
        filledQuantity: 0,
        limitPriceInr: input.limitPriceInr ?? null,
        status: 'rejected',
        rejectionReason: quote.stalenessReason ?? 'Market quote is stale.',
        estimatedChargesNote: ESTIMATED_CHARGES_NOTE,
        userConfirmed: input.userConfirmed,
      })
      .returning();

    await recordAuditEvent(db, {
      actorUserId: userId,
      action: 'paper_order.rejected_stale',
      resourceType: 'paper_order',
      resourceId: rejectedOrder?.id ?? null,
      outcome: 'denied',
      metadata: { symbol: quote.symbol, reason: 'stale_market_data' },
    });

    return { order: rejectedOrder!, trade: null, duplicatePrevented: false };
  }

  const slippageFactor =
    input.side === 'BUY' ? 1 + ESTIMATED_SLIPPAGE_BPS / 10000 : 1 - ESTIMATED_SLIPPAGE_BPS / 10000;
  const simExecPrice = round2(quote.price * slippageFactor);

  const isImmediatelyFillable =
    input.orderType === 'MARKET' ||
    (input.side === 'BUY' && (input.limitPriceInr ?? 0) >= simExecPrice) ||
    (input.side === 'SELL' && (input.limitPriceInr ?? Infinity) <= simExecPrice);

  const result = await db.transaction(async (tx) => {
    const [freshAccount] = await tx
      .select()
      .from(paperAccounts)
      .where(eq(paperAccounts.id, account.id))
      .limit(1);

    const [currentPosition] = await tx
      .select()
      .from(paperPositions)
      .where(
        and(
          eq(paperPositions.accountId, account.id),
          eq(paperPositions.instrumentId, quote.instrumentId),
        ),
      )
      .limit(1);

    // Insert initial order in 'created' state before evaluating balance/fill transitions
    const [createdOrder] = await tx
      .insert(paperOrders)
      .values({
        accountId: account.id,
        userId,
        idempotencyKey: input.idempotencyKey,
        instrumentId: quote.instrumentId,
        symbol: quote.symbol,
        side: input.side,
        orderType: input.orderType,
        quantity: input.quantity,
        filledQuantity: 0,
        limitPriceInr: input.limitPriceInr ?? null,
        status: 'created',
        rejectionReason: null,
        estimatedChargesNote: ESTIMATED_CHARGES_NOTE,
        userConfirmed: input.userConfirmed,
      })
      .returning();

    if (!createdOrder || !freshAccount) {
      throw new Error('Failed to create simulated order.');
    }

    const plannedFillQty = !isImmediatelyFillable
      ? 0
      : input.simulatePartialFill && input.quantity > 1
        ? Math.max(1, Math.floor(input.quantity / 2))
        : input.quantity;

    const grossEstimate =
      (plannedFillQty > 0 ? plannedFillQty : input.quantity) *
      (input.orderType === 'LIMIT' ? (input.limitPriceInr ?? simExecPrice) : simExecPrice);
    const feeEstimate = round2(Math.max(ESTIMATED_MIN_FEE_INR, grossEstimate * ESTIMATED_FEE_RATE));

    // Check simulated cash / inventory constraints
    if (input.side === 'BUY' && freshAccount.cashBalanceInr < grossEstimate + feeEstimate) {
      const [rejected] = await tx
        .update(paperOrders)
        .set({
          status: 'rejected',
          rejectionReason: 'Insufficient simulated INR cash balance.',
          updatedAt: new Date(),
        })
        .where(eq(paperOrders.id, createdOrder.id))
        .returning();
      return { order: rejected!, trade: null };
    }

    if (input.side === 'SELL' && (currentPosition?.quantity ?? 0) < input.quantity) {
      const [rejected] = await tx
        .update(paperOrders)
        .set({
          status: 'rejected',
          rejectionReason: `Insufficient simulated ${quote.symbol} position quantity to sell.`,
          updatedAt: new Date(),
        })
        .where(eq(paperOrders.id, createdOrder.id))
        .returning();
      return { order: rejected!, trade: null };
    }

    if (!isImmediatelyFillable) {
      const [accepted] = await tx
        .update(paperOrders)
        .set({ status: 'accepted', updatedAt: new Date() })
        .where(eq(paperOrders.id, createdOrder.id))
        .returning();
      return { order: accepted!, trade: null };
    }

    const fillValue = round2(plannedFillQty * simExecPrice);
    const fillFee = round2(Math.max(ESTIMATED_MIN_FEE_INR, fillValue * ESTIMATED_FEE_RATE));
    const nextStatus = plannedFillQty < input.quantity ? 'partially_filled' : 'filled';

    const [updatedOrder] = await tx
      .update(paperOrders)
      .set({
        status: nextStatus,
        filledQuantity: plannedFillQty,
        updatedAt: new Date(),
      })
      .where(eq(paperOrders.id, createdOrder.id))
      .returning();

    const [trade] = await tx
      .insert(paperTrades)
      .values({
        orderId: createdOrder.id,
        accountId: account.id,
        instrumentId: quote.instrumentId,
        symbol: quote.symbol,
        side: input.side,
        quantity: plannedFillQty,
        executionPriceInr: simExecPrice,
        estimatedFeeInr: fillFee,
        estimatedSlippageBps: ESTIMATED_SLIPPAGE_BPS,
      })
      .returning();

    if (input.side === 'BUY') {
      await tx
        .update(paperAccounts)
        .set({
          cashBalanceInr: round2(freshAccount.cashBalanceInr - fillValue - fillFee),
          updatedAt: new Date(),
        })
        .where(eq(paperAccounts.id, account.id));

      if (currentPosition) {
        const totalQty = currentPosition.quantity + plannedFillQty;
        const avgPrice = round2(
          (currentPosition.quantity * currentPosition.averagePriceInr + fillValue) / totalQty,
        );
        await tx
          .update(paperPositions)
          .set({ quantity: totalQty, averagePriceInr: avgPrice, updatedAt: new Date() })
          .where(eq(paperPositions.id, currentPosition.id));
      } else {
        await tx.insert(paperPositions).values({
          accountId: account.id,
          instrumentId: quote.instrumentId,
          symbol: quote.symbol,
          quantity: plannedFillQty,
          averagePriceInr: simExecPrice,
        });
      }
    } else {
      await tx
        .update(paperAccounts)
        .set({
          cashBalanceInr: round2(freshAccount.cashBalanceInr + fillValue - fillFee),
          updatedAt: new Date(),
        })
        .where(eq(paperAccounts.id, account.id));

      const remainingQty = (currentPosition?.quantity ?? 0) - plannedFillQty;
      if (currentPosition && remainingQty <= 0) {
        await tx.delete(paperPositions).where(eq(paperPositions.id, currentPosition.id));
      } else if (currentPosition) {
        await tx
          .update(paperPositions)
          .set({ quantity: remainingQty, updatedAt: new Date() })
          .where(eq(paperPositions.id, currentPosition.id));
      }
    }

    return { order: updatedOrder!, trade: trade ?? null };
  });

  await recordAuditEvent(db, {
    actorUserId: userId,
    action: `paper_order.${result.order.status}`,
    resourceType: 'paper_order',
    resourceId: result.order.id,
    outcome: result.order.status === 'rejected' ? 'denied' : 'success',
    metadata: {
      symbol: result.order.symbol,
      side: result.order.side,
      orderType: result.order.orderType,
      status: result.order.status,
      filledQuantity: result.order.filledQuantity,
      mode: 'PAPER_SIMULATED',
    },
  });

  return { ...result, duplicatePrevented: false };
}

export async function transitionPaperOrderState(
  db: AppDatabase,
  userId: string,
  orderId: string,
  rawAction: { action?: 'cancel' | 'expire' },
): Promise<PaperOrderRow> {
  const { action } = CancelOrExpirePaperOrderSchema.parse(rawAction);
  const [order] = await db
    .select()
    .from(paperOrders)
    .where(and(eq(paperOrders.id, orderId), eq(paperOrders.userId, userId)))
    .limit(1);

  if (!order) {
    throw new PaperTradingError('Simulated order not found.', 404);
  }

  if (order.status !== 'accepted' && order.status !== 'partially_filled') {
    throw new PaperTradingError(`Cannot ${action} order in "${order.status}" state.`, 409);
  }

  const nextStatus = action === 'expire' ? 'expired' : 'cancelled';
  const [updated] = await db
    .update(paperOrders)
    .set({ status: nextStatus, updatedAt: new Date() })
    .where(eq(paperOrders.id, orderId))
    .returning();

  await recordAuditEvent(db, {
    actorUserId: userId,
    action: `paper_order.${nextStatus}`,
    resourceType: 'paper_order',
    resourceId: orderId,
    outcome: 'success',
  });

  return updated!;
}
