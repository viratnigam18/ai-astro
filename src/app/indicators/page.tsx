import React from 'react';
import { getDb } from '@/db/client';
import { getSessionUser } from '@/modules/auth/session';
import { getMarketDataProvider } from '@/modules/market-data/service';
import { analyzeInstrumentAndPersistSnapshot } from '@/modules/technical-analysis/service';
import { AppShell } from '@/components/AppShell';
import { IndicatorsWorkbenchClient } from '@/components/IndicatorsWorkbenchClient';
import { StatusPill } from '@/components/StatusPill';

export const dynamic = 'force-dynamic';

export default async function IndicatorsPage() {
  const db = await getDb();
  const user = await getSessionUser(db);
  const provider = getMarketDataProvider();
  const instruments = await provider.listInstruments();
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
              <h1 className="text-xl font-bold text-slate-900">Educational Technical Indicators</h1>
              <p className="mt-1 text-sm text-slate-600">
                Deterministic SMA, EMA, RSI, MACD, Bollinger Bands, and ATR computed over{' '}
                <code>{series.provider}</code> with full parameter and limitation disclosures.
              </p>
            </div>
            <div className="flex gap-1.5">
              <StatusPill label="DETERMINISTIC MATH" variant="info" />
              <StatusPill
                label={isDelayedFeed ? 'DELAYED (~15M PROTOTYPE)' : 'SIMULATED DATA'}
                variant="demo"
              />
            </div>
          </div>
        </section>

        <IndicatorsWorkbenchClient
          isAuthenticated={Boolean(user)}
          instruments={instruments}
          initialSeries={series}
          initialIndicators={indicators}
        />
      </div>
    </AppShell>
  );
}
