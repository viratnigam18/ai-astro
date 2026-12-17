import 'server-only';
import type { PaperAccountRow, PaperOrderRow, PaperPositionRow, PaperTradeRow } from '@/db/schema';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getMarketDataProvider } from '@/modules/market-data/service';
import {
  CancelOrExpirePaperOrderSchema,
  PlacePaperOrderSchema,
  type PlacePaperOrderInput,
} from '@/modules/paper-trading/schemas';
import {
  ESTIMATED_CHARGES_NOTE,
  ESTIMATED_FEE_RATE,
  ESTIMATED_MIN_FEE_INR,
  ESTIMATED_SLIPPAGE_BPS,
  PaperTradingError,
} from '@/modules/paper-trading/service';
import { sbRecordAudit } from './data';

function round2(n: number): number {
  return Number(n.toFixed(2));
}

function mapAccount(row: Record<string, unknown>): PaperAccountRow {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    cashBalanceInr: Number(row.cash_balance_inr),
    currency: String(row.currency),
    createdAt: new Date(String(row.created_at)),
    updatedAt: new Date(String(row.updated_at)),
  };
}

function mapPosition(row: Record<string, unknown>): PaperPositionRow {
  return {
    id: String(row.id),
    accountId: String(row.account_id),
    instrumentId: String(row.instrument_id),
    symbol: String(row.symbol),
    quantity: Number(row.quantity),
    averagePriceInr: Number(row.average_price_inr),
    updatedAt: new Date(String(row.updated_at)),
  };
}

function mapOrder(row: Record<string, unknown>): PaperOrderRow {
  return {
    id: String(row.id),
    accountId: String(row.account_id),
    userId: String(row.user_id),
    idempotencyKey: String(row.idempotency_key),
    instrumentId: String(row.instrument_id),
    symbol: String(row.symbol),
    side: row.side as 'BUY' | 'SELL',
    orderType: row.order_type as 'MARKET' | 'LIMIT',
    quantity: Number(row.quantity),
    filledQuantity: Number(row.filled_quantity),
    limitPriceInr:
      row.limit_price_inr !== null && row.limit_price_inr !== undefined
        ? Number(row.limit_price_inr)
        : null,
    status: row.status as PaperOrderRow['status'],
    rejectionReason: row.rejection_reason ? String(row.rejection_reason) : null,
    estimatedChargesNote: String(row.estimated_charges_note),
    userConfirmed: Boolean(row.user_confirmed),
    createdAt: new Date(String(row.created_at)),
    updatedAt: new Date(String(row.updated_at)),
  };
}

function mapTrade(row: Record<string, unknown>): PaperTradeRow {
  return {
    id: String(row.id),
    orderId: String(row.order_id),
    accountId: String(row.account_id),
    instrumentId: String(row.instrument_id),
    symbol: String(row.symbol),
    side: row.side as 'BUY' | 'SELL',
    quantity: Number(row.quantity),
    executionPriceInr: Number(row.execution_price_inr),
    estimatedFeeInr: Number(row.estimated_fee_inr),
    estimatedSlippageBps: Number(row.estimated_slippage_bps),
    executedAt: new Date(String(row.executed_at)),
  };
}

export async function sbGetOrCreatePaperAccount(userId: string): Promise<PaperAccountRow> {
  const supabase = await createSupabaseServerClient();
  const { data: existing, error: selErr } = await supabase
    .from('paper_accounts')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (selErr) {
    throw new Error(selErr.message);
  }
  if (existing) {
    return mapAccount(existing as Record<string, unknown>);
  }

  const { data: inserted, error: insErr } = await supabase
    .from('paper_accounts')
    .upsert(
      { user_id: userId, cash_balance_inr: 1000000, currency: 'INR' },
      { onConflict: 'user_id' },
    )
    .select('*')
    .single();

  if (insErr || !inserted) {
    throw new Error(insErr?.message ?? 'Failed to initialize Supabase paper account.');
  }

  return mapAccount(inserted as Record<string, unknown>);
}

export async function sbGetPaperPortfolioSummary(userId: string): Promise<{
  account: PaperAccountRow;
  positions: PaperPositionRow[];
  orders: PaperOrderRow[];
  trades: PaperTradeRow[];
  statusLabel: string;
}> {
  const account = await sbGetOrCreatePaperAccount(userId);
  const supabase = await createSupabaseServerClient();

  const [posRes, ordRes, trdRes] = await Promise.all([
    supabase.from('paper_positions').select('*').eq('account_id', account.id),
    supabase
      .from('paper_orders')
      .select('*')
      .eq('account_id', account.id)
      .order('created_at', { ascending: false })
      .limit(30),
    supabase
      .from('paper_trades')
      .select('*')
      .eq('account_id', account.id)
      .order('executed_at', { ascending: false })
      .limit(30),
  ]);

  if (posRes.error) throw new Error(posRes.error.message);
  if (ordRes.error) throw new Error(ordRes.error.message);
  if (trdRes.error) throw new Error(trdRes.error.message);

  return {
    account,
    positions: (posRes.data ?? []).map((r) => mapPosition(r as Record<string, unknown>)),
    orders: (ordRes.data ?? []).map((r) => mapOrder(r as Record<string, unknown>)),
    trades: (trdRes.data ?? []).map((r) => mapTrade(r as Record<string, unknown>)),
    statusLabel: 'PAPER / SIMULATED — SUPABASE PERSISTENT (NOT LIVE TRADING)',
  };
}

export async function sbPlaceSimulatedPaperOrder(
  userId: string,
  rawInput: PlacePaperOrderInput,
): Promise<{ order: PaperOrderRow; trade: PaperTradeRow | null; duplicatePrevented: boolean }> {
  const input = PlacePaperOrderSchema.parse(rawInput);

  const marketProvider = getMarketDataProvider();
  const quote = await marketProvider.getQuote(input.symbol, {
    simulateStale: input.simulateStaleFeed,
  });

  const slippageFactor =
    input.side === 'BUY' ? 1 + ESTIMATED_SLIPPAGE_BPS / 10000 : 1 - ESTIMATED_SLIPPAGE_BPS / 10000;
  const simExecPrice = round2(quote.price * slippageFactor);

  const isImmediatelyFillable =
    input.orderType === 'MARKET' ||
    (input.side === 'BUY' && (input.limitPriceInr ?? 0) >= simExecPrice) ||
    (input.side === 'SELL' && (input.limitPriceInr ?? Infinity) <= simExecPrice);

  const plannedFillQty =
    quote.isStale || !isImmediatelyFillable
      ? 0
      : input.simulatePartialFill && input.quantity > 1
        ? Math.max(1, Math.floor(input.quantity / 2))
        : input.quantity;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('execute_paper_order', {
    p_idempotency_key: input.idempotencyKey,
    p_instrument_id: quote.instrumentId,
    p_symbol: quote.symbol,
    p_side: input.side,
    p_order_type: input.orderType,
    p_quantity: input.quantity,
    p_limit_price_inr: input.limitPriceInr ?? null,
    p_sim_exec_price: simExecPrice,
    p_is_immediately_fillable: isImmediatelyFillable,
    p_planned_fill_qty: plannedFillQty,
    p_is_stale: quote.isStale,
    p_staleness_reason: quote.stalenessReason,
    p_estimated_charges_note: ESTIMATED_CHARGES_NOTE,
    p_user_confirmed: input.userConfirmed,
    p_estimated_slippage_bps: ESTIMATED_SLIPPAGE_BPS,
    p_estimated_fee_rate: ESTIMATED_FEE_RATE,
    p_estimated_min_fee_inr: ESTIMATED_MIN_FEE_INR,
  });

  if (error || !data) {
    throw new PaperTradingError(error?.message ?? 'Failed to execute simulated paper order.', 400);
  }

  const rpcResult = data as {
    order: Record<string, unknown>;
    trade: Record<string, unknown> | null;
    duplicatePrevented: boolean;
  };
  const order = mapOrder(rpcResult.order);
  const trade = rpcResult.trade ? mapTrade(rpcResult.trade) : null;

  if (!rpcResult.duplicatePrevented) {
    await sbRecordAudit({
      actorUserId: userId,
      action: `paper_order.${order.status}`,
      resourceType: 'paper_order',
      resourceId: order.id,
      outcome: order.status === 'rejected' ? 'denied' : 'success',
      metadata: {
        symbol: order.symbol,
        side: order.side,
        orderType: order.orderType,
        status: order.status,
        filledQuantity: order.filledQuantity,
        mode: 'PAPER_SIMULATED_SUPABASE',
      },
    });
  }

  return {
    order,
    trade,
    duplicatePrevented: Boolean(rpcResult.duplicatePrevented),
  };
}

export async function sbTransitionPaperOrderState(
  userId: string,
  orderId: string,
  rawAction: { action?: 'cancel' | 'expire' },
): Promise<PaperOrderRow> {
  const { action } = CancelOrExpirePaperOrderSchema.parse(rawAction);
  const supabase = await createSupabaseServerClient();

  const { data: existing, error: selErr } = await supabase
    .from('paper_orders')
    .select('*')
    .eq('id', orderId)
    .eq('user_id', userId)
    .maybeSingle();

  if (selErr) {
    throw new Error(selErr.message);
  }
  if (!existing) {
    throw new PaperTradingError('Simulated order not found.', 404);
  }
  if (existing.status !== 'accepted' && existing.status !== 'partially_filled') {
    throw new PaperTradingError(`Cannot ${action} order in "${existing.status}" state.`, 409);
  }

  const nextStatus = action === 'expire' ? 'expired' : 'cancelled';
  const { data: updated, error: updErr } = await supabase
    .from('paper_orders')
    .update({ status: nextStatus, updated_at: new Date().toISOString() })
    .eq('id', orderId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (updErr || !updated) {
    throw new Error(updErr?.message ?? 'Failed to update simulated order.');
  }

  await sbRecordAudit({
    actorUserId: userId,
    action: `paper_order.${nextStatus}`,
    resourceType: 'paper_order',
    resourceId: orderId,
    outcome: 'success',
    metadata: { mode: 'PAPER_SIMULATED_SUPABASE' },
  });

  return mapOrder(updated as Record<string, unknown>);
}
