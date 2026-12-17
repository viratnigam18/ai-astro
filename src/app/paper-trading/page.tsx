import React from 'react';
import Link from 'next/link';
import { getDb } from '@/db/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getSessionUser } from '@/modules/auth/session';
import { getBrokerAdapter } from '@/modules/broker-adapter/service';
import { getMarketDataProvider } from '@/modules/market-data/service';
import { getPaperPortfolioSummary } from '@/modules/paper-trading/service';
import { sbGetPaperPortfolioSummary } from '@/modules/supabase/paper-trading';
import { AppShell } from '@/components/AppShell';
import { PaperTradingClient } from '@/components/PaperTradingClient';
import { StatusPill } from '@/components/StatusPill';

export const dynamic = 'force-dynamic';

export default async function PaperTradingPage() {
  const db = await getDb();
  const user = await getSessionUser(db);
  const marketProvider = getMarketDataProvider();
  const instruments = await marketProvider.listInstruments();
  const quotes = await Promise.all(
    instruments.map((inst) => marketProvider.getQuote(inst.instrumentId)),
  );

  const portfolio = user
    ? isSupabaseConfigured()
      ? await sbGetPaperPortfolioSummary(user.id)
      : await getPaperPortfolioSummary(db, user.id)
    : null;
  const brokerCapabilities = getBrokerAdapter().getCapabilities();

  const isDelayedFeed = quotes.some((q) => q.status === 'DELAYED');

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Paper Trading &amp; Order Simulation
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Practice simulated orders using{' '}
                {isDelayedFeed
                  ? '~15m delayed India NSE/BSE prototype quotes'
                  : 'synthetic market data'}{' '}
                and fake INR balance. Zero real funds, zero broker credentials, and zero live
                exchange calls.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {isDelayedFeed && <StatusPill label="DELAYED QUOTES (PROTOTYPE)" variant="info" />}
              <StatusPill label="PAPER / SIMULATED" variant="demo" />
              <StatusPill label="NO LIVE BROKER" variant="not-live" />
            </div>
          </div>
        </section>

        {!user || !portfolio ? (
          <section className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              Sign in to access your simulated paper trading ledger
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Simulated paper accounts start with ₹1,000,000 fake INR balance for educational order
              practice.
            </p>
            <div className="mt-4 flex justify-center gap-3">
              <Link
                href="/login"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Create Account
              </Link>
            </div>
          </section>
        ) : (
          <PaperTradingClient
            quotes={quotes}
            initialAccount={portfolio.account}
            initialPositions={portfolio.positions}
            initialOrders={portfolio.orders.map((o) => ({
              ...o,
              createdAt: o.createdAt.toISOString(),
            }))}
            initialTrades={portfolio.trades.map((t) => ({
              ...t,
              executedAt: t.executedAt.toISOString(),
            }))}
            brokerCapabilities={brokerCapabilities}
          />
        )}
      </div>
    </AppShell>
  );
}
