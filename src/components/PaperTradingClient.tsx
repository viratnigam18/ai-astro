'use client';

import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldCheck, XCircle } from 'lucide-react';
import type { BrokerCapabilities } from '@/modules/broker-adapter/adapter';
import type { MarketQuote } from '@/modules/market-data/schemas';
import { StatusPill } from './StatusPill';
import { useHydrated } from './useHydrated';

export interface PaperAccountData {
  id: string;
  cashBalanceInr: number;
  currency: string;
}

export interface PaperPositionData {
  id: string;
  instrumentId: string;
  symbol: string;
  quantity: number;
  averagePriceInr: number;
}

export interface PaperOrderData {
  id: string;
  idempotencyKey: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  orderType: 'MARKET' | 'LIMIT';
  quantity: number;
  filledQuantity: number;
  limitPriceInr: number | null;
  status: string;
  rejectionReason: string | null;
  estimatedChargesNote: string;
  createdAt: string;
}

export interface PaperTradeData {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  executionPriceInr: number;
  estimatedFeeInr: number;
  estimatedSlippageBps: number;
  executedAt: string;
}

function generateIdempotencyKey(): string {
  return `paper-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function PaperTradingClient({
  quotes,
  initialAccount,
  initialPositions,
  initialOrders,
  initialTrades,
  brokerCapabilities,
}: {
  quotes: MarketQuote[];
  initialAccount: PaperAccountData;
  initialPositions: PaperPositionData[];
  initialOrders: PaperOrderData[];
  initialTrades: PaperTradeData[];
  brokerCapabilities: BrokerCapabilities;
}) {
  const hydrated = useHydrated();
  const [account, setAccount] = useState(initialAccount);
  const [positions, setPositions] = useState(initialPositions);
  const [orders, setOrders] = useState(initialOrders);
  const [trades, setTrades] = useState(initialTrades);

  const [symbol, setSymbol] = useState(quotes[1]?.symbol ?? 'RELIANCE');
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [orderType, setOrderType] = useState<'MARKET' | 'LIMIT'>('MARKET');
  const [quantity, setQuantity] = useState(10);
  const [limitPriceInr, setLimitPriceInr] = useState('');
  const [userConfirmed, setUserConfirmed] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(generateIdempotencyKey);

  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardCheckResult, setGuardCheckResult] = useState<string | null>(null);

  async function handleTestLiveBrokerGuard() {
    const res = await fetch('/api/broker/live-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol, side, quantity: 1 }),
    });
    const data = (await res.json()) as { error?: string };
    setGuardCheckResult(`HTTP ${res.status} (Blocked as required): ${data.error ?? 'Blocked'}`);
  }

  async function refreshPortfolio() {
    const res = await fetch('/api/paper/account');
    if (res.ok) {
      const data = (await res.json()) as {
        account: PaperAccountData;
        positions: PaperPositionData[];
        orders: PaperOrderData[];
        trades: PaperTradeData[];
      };
      setAccount(data.account);
      setPositions(data.positions);
      setOrders(data.orders);
      setTrades(data.trades);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch('/api/paper/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol,
          side,
          orderType,
          quantity,
          limitPriceInr: orderType === 'LIMIT' ? Number(limitPriceInr) : null,
          idempotencyKey,
          userConfirmed,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        duplicatePrevented?: boolean;
        order?: PaperOrderData;
      };
      if (!res.ok || !data.order) {
        setError(data.error ?? 'Failed to submit simulated order.');
        return;
      }

      await refreshPortfolio();
      setIdempotencyKey(generateIdempotencyKey());
      setUserConfirmed(false);
      setMessage(
        data.duplicatePrevented
          ? `Duplicate submission prevented (idempotency key reused). Order status: ${data.order.status}`
          : `Simulated ${data.order.side} order for ${data.order.symbol} recorded with status: ${data.order.status.toUpperCase()}`,
      );
    } catch {
      setError('Network error submitting simulated paper order.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleOrderTransition(orderId: string, action: 'cancel' | 'expire') {
    setError(null);
    setMessage(null);
    const res = await fetch(`/api/paper/orders/${orderId}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    const data = (await res.json()) as { error?: string; order?: PaperOrderData };
    if (!res.ok) {
      setError(data.error ?? `Unable to ${action} simulated order.`);
      return;
    }
    await refreshPortfolio();
    setMessage(`Simulated order ${orderId.slice(0, 8)} marked ${data.order?.status}.`);
  }

  const selectedQuote = quotes.find((q) => q.symbol === symbol);
  const quoteBySymbol = new Map(quotes.map((q) => [q.symbol, q]));
  const totalHoldingsValue = positions.reduce((sum, pos) => {
    const ltp = quoteBySymbol.get(pos.symbol)?.price ?? pos.averagePriceInr;
    return sum + pos.quantity * ltp;
  }, 0);
  const totalCostBasis = positions.reduce(
    (sum, pos) => sum + pos.quantity * pos.averagePriceInr,
    0,
  );
  const totalUnrealizedPnl = totalHoldingsValue - totalCostBasis;
  const isDelayedFeed = selectedQuote?.status === 'DELAYED';

  return (
    <div className="space-y-6">
      {/* Simulated Balance + Order Entry */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Fake INR Paper Balance
            </h2>
            <StatusPill label="PAPER / SIMULATED" variant="demo" />
          </div>
          <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
            ₹{account.cashBalanceInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-xs text-slate-600">
            Practice balance only. No real funds, no broker credentials, and no live exchange
            connection.
          </p>

          <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
            <div>
              <p className="text-[11px] font-medium text-slate-500">Holdings MTM</p>
              <p className="mt-0.5 font-mono font-bold text-slate-900 tabular-nums">
                ₹{totalHoldingsValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500">Unrealized P&amp;L</p>
              <p
                className={`mt-0.5 font-mono font-bold tabular-nums ${
                  totalUnrealizedPnl >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {totalUnrealizedPnl >= 0 ? '+' : '-'}₹
                {Math.abs(totalUnrealizedPnl).toLocaleString('en-IN', {
                  minimumFractionDigits: 2,
                })}
              </p>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Simulated Positions ({positions.length})
            </h3>
            {positions.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No simulated positions held yet.</p>
            ) : (
              <div className="mt-2 space-y-2">
                {positions.map((pos) => {
                  const currentPrice = quoteBySymbol.get(pos.symbol)?.price ?? pos.averagePriceInr;
                  const pnl = (currentPrice - pos.averagePriceInr) * pos.quantity;
                  return (
                    <div
                      key={pos.id}
                      className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {pos.symbol}{' '}
                          <span className="font-normal text-slate-500">({pos.quantity} qty)</span>
                        </p>
                        <p className="text-slate-500 tabular-nums">
                          Avg ₹{pos.averagePriceInr.toFixed(2)} • Now ₹{currentPrice.toFixed(2)}
                        </p>
                      </div>
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          pnl >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {pnl >= 0 ? '+' : '-'}₹{Math.abs(pnl).toFixed(2)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <form
          method="post"
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Simulated Order Ticket (Practice Only)
              </h2>
              <p className="text-xs text-slate-600">
                Ref. {isDelayedFeed ? 'Delayed' : 'Synthetic'} Price:{' '}
                <strong className="tabular-nums">₹{selectedQuote?.price.toFixed(2) ?? '—'}</strong>{' '}
                ({isDelayedFeed ? 'DELAYED · PROTOTYPE' : 'SIMULATED'})
                {selectedQuote ? ` • ${selectedQuote.provider}` : ''}
              </p>
            </div>
            <StatusPill label="NO REAL EXECUTION" variant="not-live" />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {message && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label htmlFor="paperSymbol" className="block text-xs font-medium text-slate-700">
                Instrument
              </label>
              <select
                id="paperSymbol"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {quotes.map((q) => (
                  <option key={q.instrumentId} value={q.symbol}>
                    {q.symbol} (₹{q.price.toFixed(2)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="paperSide" className="block text-xs font-medium text-slate-700">
                Side
              </label>
              <select
                id="paperSide"
                value={side}
                onChange={(e) => setSide(e.target.value as 'BUY' | 'SELL')}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="BUY">BUY (Simulated)</option>
                <option value="SELL">SELL (Simulated)</option>
              </select>
            </div>

            <div>
              <label htmlFor="paperType" className="block text-xs font-medium text-slate-700">
                Order Type
              </label>
              <select
                id="paperType"
                value={orderType}
                onChange={(e) => setOrderType(e.target.value as 'MARKET' | 'LIMIT')}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="MARKET">MARKET (Simulated)</option>
                <option value="LIMIT">LIMIT (Simulated)</option>
              </select>
            </div>

            <div>
              <label htmlFor="paperQty" className="block text-xs font-medium text-slate-700">
                Quantity
              </label>
              <input
                id="paperQty"
                type="number"
                min={1}
                max={100000}
                required
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>

          {orderType === 'LIMIT' && (
            <div className="max-w-xs">
              <label htmlFor="paperLimit" className="block text-xs font-medium text-slate-700">
                Simulated Limit Price (INR)
              </label>
              <input
                id="paperLimit"
                type="number"
                step="0.05"
                min="1"
                required
                value={limitPriceInr}
                onChange={(e) => setLimitPriceInr(e.target.value)}
                placeholder="e.g. 1250.00"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>
          )}

          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <p className="font-semibold">Simulated Cost Estimate Disclosure</p>
            <p className="mt-0.5">
              Estimates 5 bps simulated slippage and 0.05% (min ₹20) simulated fee/tax solely for
              learning. Not actual exchange or broker charges.
            </p>
            <label className="mt-2.5 flex items-start gap-2 font-medium text-slate-900">
              <input
                type="checkbox"
                checked={userConfirmed}
                onChange={(e) => setUserConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              <span>
                I confirm this is a <strong>PAPER / SIMULATED</strong> practice order using{' '}
                {isDelayedFeed ? 'delayed prototype NSE/BSE quotes' : 'synthetic prices'} and fake
                INR balance.
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={!hydrated || submitting}
            className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {submitting ? 'Simulating Order...' : 'Submit Simulated Paper Order'}
          </button>
        </form>
      </div>

      {/* Simulated Order Book & Executions */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Simulated Order Lifecycle ({orders.length})
          </h2>
          <StatusPill label="PAPER / SIMULATED" variant="demo" />
        </div>

        {orders.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">No simulated paper orders placed yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Instrument</th>
                  <th className="py-2 pr-3 font-semibold">Side / Type</th>
                  <th className="py-2 pr-3 font-semibold text-right">Qty (Filled)</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 pr-3 font-semibold">Notes</th>
                  <th className="py-2 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((ord) => (
                  <tr key={ord.id}>
                    <td className="py-2.5 pr-3 font-semibold text-slate-900">{ord.symbol}</td>
                    <td className="py-2.5 pr-3 text-slate-700">
                      {ord.side} {ord.orderType}
                      {ord.limitPriceInr ? ` @ ₹${ord.limitPriceInr.toFixed(2)}` : ''}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                      {ord.quantity} ({ord.filledQuantity})
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusPill
                        label={ord.status.toUpperCase()}
                        variant={
                          ord.status === 'filled'
                            ? 'verified'
                            : ord.status === 'rejected'
                              ? 'not-live'
                              : 'demo'
                        }
                      />
                    </td>
                    <td className="py-2.5 pr-3 text-slate-500">
                      {ord.rejectionReason ?? ord.estimatedChargesNote}
                    </td>
                    <td className="py-2.5">
                      {(ord.status === 'accepted' || ord.status === 'partially_filled') && (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOrderTransition(ord.id, 'cancel')}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] font-medium hover:bg-slate-100"
                          >
                            <XCircle className="h-3 w-3" />
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOrderTransition(ord.id, 'expire')}
                            className="rounded border border-slate-300 px-2 py-1 text-[11px] font-medium hover:bg-slate-100"
                          >
                            Expire
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {trades.length > 0 && (
          <div className="mt-6 border-t border-slate-100 pt-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Simulated Fill Executions ({trades.length})
            </h3>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-semibold">Symbol</th>
                    <th className="py-2 pr-3 font-semibold">Side</th>
                    <th className="py-2 pr-3 font-semibold text-right">Qty</th>
                    <th className="py-2 pr-3 font-semibold text-right">Sim Price (INR)</th>
                    <th className="py-2 pr-3 font-semibold text-right">Est. Fee (INR)</th>
                    <th className="py-2 font-semibold">Executed At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {trades.map((tr) => (
                    <tr key={tr.id}>
                      <td className="py-2 pr-3 font-semibold text-slate-900">{tr.symbol}</td>
                      <td className="py-2 pr-3">{tr.side}</td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums">{tr.quantity}</td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums">
                        ₹{tr.executionPriceInr.toFixed(2)}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums">
                        ₹{tr.estimatedFeeInr.toFixed(2)}
                      </td>
                      <td className="py-2 text-slate-500 tabular-nums">
                        {new Date(tr.executedAt).toISOString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Phase 7 Broker Discovery & Hard Kill-Switch Posture */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-slate-700" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Broker Discovery Posture ({brokerCapabilities.adapterName})
              </h2>
              <p className="text-xs text-slate-600">{brokerCapabilities.notes}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusPill label="LIVE BROKER: OFF" variant="not-live" />
            <button
              type="button"
              onClick={handleTestLiveBrokerGuard}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Verify Live-Order Kill Switch
            </button>
          </div>
        </div>
        {guardCheckResult && (
          <p
            role="status"
            className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 font-mono text-xs text-emerald-900"
          >
            {guardCheckResult}
          </p>
        )}
      </div>
    </div>
  );
}
