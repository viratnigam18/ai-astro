import React from 'react';
import Link from 'next/link';
import { getDb } from '@/db/client';
import { getServerConfig } from '@/lib/env';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getSessionUser } from '@/modules/auth/session';
import { getMarketDataProvider } from '@/modules/market-data/service';
import { getPaperPortfolioSummary } from '@/modules/paper-trading/service';
import { getBirthProfileForUser } from '@/modules/privacy/service';
import { sbGetBirthProfile } from '@/modules/supabase/data';
import { sbGetPaperPortfolioSummary } from '@/modules/supabase/paper-trading';
import {
  PHASE1_SAMPLE_INSTRUMENTS,
  PHASE1_SAMPLE_MUHURAT_SLOTS,
  PHASE1_SAMPLE_PORTFOLIO,
} from '@/modules/mvp-samples/data';
import { AppShell } from '@/components/AppShell';
import { StatusPill } from '@/components/StatusPill';

export const dynamic = 'force-dynamic';

export default async function OverviewPage() {
  const db = await getDb();
  const user = await getSessionUser(db);
  const config = getServerConfig();
  const [birthProfile, paperSummary] = user
    ? await Promise.all([
        isSupabaseConfigured() ? sbGetBirthProfile(user.id) : getBirthProfileForUser(db, user.id),
        isSupabaseConfigured()
          ? sbGetPaperPortfolioSummary(user.id)
          : getPaperPortfolioSummary(db, user.id),
      ])
    : [null, null];

  const marketQuotes =
    config.marketDataPrototypeFeed === 'yahoo-delayed'
      ? await (async () => {
          const provider = getMarketDataProvider();
          const instruments = await provider.listInstruments();
          return Promise.all(instruments.map((inst) => provider.getQuote(inst.instrumentId)));
        })()
      : null;

  const quotePriceBySymbol = new Map((marketQuotes ?? []).map((q) => [q.symbol, q.price] as const));
  const demoCash = paperSummary?.account.cashBalanceInr ?? PHASE1_SAMPLE_PORTFOLIO.cashBalanceInr;
  const demoEquity = paperSummary
    ? paperSummary.positions.reduce(
        (sum, pos) =>
          sum + pos.quantity * (quotePriceBySymbol.get(pos.symbol) ?? pos.averagePriceInr),
        0,
      )
    : PHASE1_SAMPLE_PORTFOLIO.simulatedEquityInr;
  const isDelayedFeed = Boolean(marketQuotes?.some((q) => q.status === 'DELAYED'));
  const snapshotItems = marketQuotes
    ? marketQuotes.slice(0, 4).map((q) => ({
        instrumentId: q.instrumentId,
        symbol: q.symbol,
        exchange: q.exchange,
        status: q.status === 'DELAYED' ? 'DELAYED (~15M)' : q.status,
        lastPrice: q.price,
        changePct: q.changePct,
      }))
    : PHASE1_SAMPLE_INSTRUMENTS.slice(0, 4);

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        {/* Hero / Compliance Summary */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill label="PHASE 1 MVP" variant="info" />
                <StatusPill label="DEMO / SIMULATED" variant="demo" />
                <StatusPill label="NOT A BROKER" variant="not-live" />
              </div>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
                AstroTrade — Educational Astrology &amp; Market Analytics
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Informational prototype combining reproducible Vedic birth-chart conventions,
                versioned Muhurat schedules, and{' '}
                {isDelayedFeed
                  ? '~15m delayed India NSE/BSE prototype quotes'
                  : 'synthetic NSE/BSE market data'}
                . This platform does not provide stock-specific BUY/SELL/HOLD recommendations,
                personalised financial advice, or live broker execution.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {!user ? (
                <>
                  <Link
                    href="/register"
                    className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                  >
                    Create Account
                  </Link>
                  <Link
                    href="/login"
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Sign In
                  </Link>
                </>
              ) : !birthProfile ? (
                <Link
                  href="/onboarding"
                  className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-600"
                >
                  Complete Birth Profile Onboarding
                </Link>
              ) : (
                <Link
                  href="/astrology"
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                >
                  View Astrology Profile
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* Key Metric Cards */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Demo Portfolio Balance
              </span>
              <StatusPill label="SIMULATED" variant="demo" />
            </div>
            <p className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
              ₹{(demoCash + demoEquity).toLocaleString('en-IN')}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Fake INR cash (₹{demoCash.toLocaleString('en-IN')}) + simulated equity (₹
              {demoEquity.toLocaleString('en-IN')}). Zero real funds.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Astrology Profile Status
              </span>
              <StatusPill
                label={birthProfile ? 'SAVED' : 'NOT CONFIGURED'}
                variant={birthProfile ? 'verified' : 'disabled'}
              />
            </div>
            <p className="mt-3 text-lg font-bold text-slate-900">
              {birthProfile ? birthProfile.birthPlace : 'Awaiting Birth Details'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {birthProfile
                ? `Timezone: ${birthProfile.timezone} • Certainty: ${birthProfile.timeCertainty}`
                : 'Sign in and consent to birth-data processing to configure your Vedic profile.'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Sample Muhurat Window
              </span>
              <StatusPill label="SAMPLE" variant="info" />
            </div>
            <p className="mt-3 text-lg font-bold text-slate-900">
              {PHASE1_SAMPLE_MUHURAT_SLOTS[0]?.label}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {PHASE1_SAMPLE_MUHURAT_SLOTS[0]?.windowIst} • Rule{' '}
              {PHASE1_SAMPLE_MUHURAT_SLOTS[0]?.ruleVersion}
            </p>
          </div>
        </section>

        {/* Synthetic Market Snapshot + Regulatory Gate Status */}
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                {isDelayedFeed
                  ? 'India Market Snapshot (Delayed Prototype)'
                  : 'Synthetic Market Snapshot'}
              </h2>
              <Link
                href="/markets"
                className="text-xs font-semibold text-indigo-700 hover:underline"
              >
                View all &rarr;
              </Link>
            </div>
            <div className="mt-3 divide-y divide-slate-100">
              {snapshotItems.map((item) => (
                <div
                  key={item.instrumentId}
                  className="flex items-center justify-between py-2.5 text-sm"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{item.symbol}</p>
                    <p className="text-[11px] text-slate-500">
                      {item.exchange} • {item.status}
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-mono font-semibold text-slate-900">
                      ₹{item.lastPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </p>
                    <p
                      className={`text-xs font-medium ${
                        item.changePct >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {item.changePct >= 0 ? '+' : ''}
                      {item.changePct.toFixed(2)}%
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Mandatory Feature Gate Posture
              </h2>
              <StatusPill label="FAIL-CLOSED" variant="not-live" />
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Server-enforced compliance gates active in this build (cannot be bypassed by UI
              disclaimers):
            </p>
            <dl className="mt-3 divide-y divide-slate-100 text-xs">
              {[
                { name: 'Live Broker Execution', enabled: config.flags.liveBrokerEnabled },
                { name: 'Automated Algo Orders', enabled: config.flags.autoTradingEnabled },
                {
                  name: 'Public Stock Recommendations (RA)',
                  enabled: config.flags.publicRecommendationsEnabled,
                },
                {
                  name: 'Personalised Financial Advice (IA)',
                  enabled: config.flags.personalizedAdviceEnabled,
                },
                {
                  name: 'Live Multi-User Market Feed',
                  enabled: config.flags.liveMarketDataEnabled,
                },
                {
                  name: 'Real Ephemeris (Swiss Eph. Gate)',
                  enabled: config.flags.realEphemerisEnabled,
                },
                {
                  name: 'Internal Research Lab (Admin Only)',
                  enabled: config.flags.researchLabEnabled,
                },
              ].map((gate) => (
                <div key={gate.name} className="flex items-center justify-between py-2">
                  <dt className="font-medium text-slate-700">{gate.name}</dt>
                  <dd>
                    <StatusPill
                      label={gate.enabled ? 'ENABLED (ADMIN)' : 'DISABLED (OFF)'}
                      variant={gate.enabled ? 'info' : 'disabled'}
                    />
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
