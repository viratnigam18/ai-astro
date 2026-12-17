import React from 'react';
import { getDb } from '@/db/client';
import { getSessionUser } from '@/modules/auth/session';
import {
  ensureMarketInstrumentsSeeded,
  getMarketDataProvider,
} from '@/modules/market-data/service';
import { analyzeInstrumentAndPersistSnapshot } from '@/modules/technical-analysis/service';
import { AppShell } from '@/components/AppShell';
import { MarketOverviewClient } from '@/components/MarketOverviewClient';
import { StatusPill } from '@/components/StatusPill';

export const dynamic = 'force-dynamic';

export default async function MarketsPage() {
  const db = await getDb();
  const user = await getSessionUser(db);
  await ensureMarketInstrumentsSeeded(db);

  const provider = getMarketDataProvider();
  const instruments = await provider.listInstruments();
  const quotes = await Promise.all(instruments.map((inst) => provider.getQuote(inst.instrumentId)));
  const { series, indicators } = await analyzeInstrumentAndPersistSnapshot(db, 'NIFTY50', {
    barsCount: 90,
  });

  const isDelayedFeed = series.status === 'DELAYED';

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {isDelayedFeed
                  ? 'Market Overview (India Delayed Prototype Feed)'
                  : 'Market Overview (Synthetic Instruments)'}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                India NSE/BSE instruments via <code>{provider.providerName}</code>. Personal broker
                API feeds are never redistributed here.
              </p>
            </div>
            <StatusPill
              label={isDelayedFeed ? 'DELAYED (~15M PROTOTYPE)' : 'DEMO / SIMULATED'}
              variant="demo"
            />
          </div>
        </section>

        <MarketOverviewClient
          quotes={quotes}
          initialSeries={series}
          initialIndicators={indicators}
        />
      </div>
    </AppShell>
  );
}
