'use client';

import React, { useState } from 'react';
import { AlertCircle, Loader2, Inbox } from 'lucide-react';
import type { MarketQuote, OHLCVSeries } from '@/modules/market-data/schemas';
import type { IndicatorBundleResult } from '@/modules/technical-analysis/indicators';
import { MarketChartClient } from './MarketChartClient';
import { StatusPill } from './StatusPill';

type ViewState = 'ready' | 'loading' | 'empty' | 'error';

export function MarketOverviewClient({
  quotes,
  initialSeries,
  initialIndicators,
}: {
  quotes: MarketQuote[];
  initialSeries: OHLCVSeries;
  initialIndicators: IndicatorBundleResult;
}) {
  const [viewState, setViewState] = useState<ViewState>('ready');
  const [selectedSymbol, setSelectedSymbol] = useState(initialSeries.symbol);
  const [series, setSeries] = useState<OHLCVSeries>(initialSeries);
  const [indicators, setIndicators] = useState<IndicatorBundleResult>(initialIndicators);
  const [simulateStale, setSimulateStale] = useState(false);

  async function loadInstrument(symbol: string, staleFlag: boolean) {
    setSelectedSymbol(symbol);
    setSimulateStale(staleFlag);
    setViewState('loading');
    try {
      const res = await fetch(
        `/api/markets/analysis?symbol=${encodeURIComponent(symbol)}&simulateStale=${staleFlag}`,
      );
      if (!res.ok) {
        setViewState('error');
        return;
      }
      const data = (await res.json()) as {
        series: OHLCVSeries;
        indicators: IndicatorBundleResult;
      };
      setSeries(data.series);
      setIndicators(data.indicators);
      setViewState('ready');
    } catch {
      setViewState('error');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            {series.status === 'DELAYED'
              ? 'India NSE/BSE Delayed Prototype Provider'
              : 'Synthetic NSE/BSE Market Provider'}{' '}
            (<code>{series.provider}</code>)
          </p>
          <p className="text-xs text-slate-600">
            Click any instrument to load OHLCV candles, indicator values, and provenance metadata.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadInstrument(selectedSymbol, !simulateStale)}
            className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
              simulateStale
                ? 'border-rose-300 bg-rose-50 text-rose-800'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {simulateStale ? 'Stale Fixture: ON' : 'Test Stale Quote'}
          </button>

          <div className="flex items-center gap-1" role="group" aria-label="Preview UI states">
            {(['ready', 'loading', 'empty', 'error'] as const).map((state) => (
              <button
                key={state}
                type="button"
                onClick={() => setViewState(state)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium capitalize ${
                  viewState === state
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {state}
              </button>
            ))}
          </div>
        </div>
      </div>

      {viewState === 'loading' && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-12 text-center shadow-sm">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
          <p className="mt-3 text-sm font-medium text-slate-800">
            Loading synthetic market fixtures...
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Checking provenance timestamps, holiday calendar, and simulated status labels.
          </p>
        </div>
      )}

      {viewState === 'empty' && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-12 text-center shadow-sm">
          <Inbox className="h-7 w-7 text-slate-400" />
          <p className="mt-3 text-sm font-medium text-slate-800">
            No synthetic instruments match your filter
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Switch back to Ready state to inspect seeded NSE/BSE instruments.
          </p>
        </div>
      )}

      {viewState === 'error' && (
        <div
          role="alert"
          className="flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50 p-10 text-center shadow-sm"
        >
          <AlertCircle className="h-7 w-7 text-rose-700" />
          <p className="mt-3 text-sm font-semibold text-rose-900">
            Simulated Feed Unavailable / Stale Data Guard Triggered
          </p>
          <p className="mt-1 max-w-md text-xs text-rose-800">
            Fail-closed behaviour: when quote timestamps are stale or unmapped, AstroTrade surfaces
            explicit diagnostics rather than displaying unverified figures.
          </p>
          <button
            type="button"
            onClick={() => loadInstrument('NIFTY50', false)}
            className="mt-4 rounded-lg bg-rose-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
          >
            Reset to Synthetic Sample Data
          </button>
        </div>
      )}

      {viewState === 'ready' && (
        <>
          <MarketChartClient series={series} indicators={indicators} />

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Instrument</th>
                    <th className="px-4 py-3 font-semibold">Exchange</th>
                    <th className="px-4 py-3 font-semibold text-right">
                      {quotes[0]?.status === 'DELAYED'
                        ? 'Delayed Price (INR)'
                        : 'Sample Price (INR)'}
                    </th>
                    <th className="px-4 py-3 font-semibold text-right">
                      {quotes[0]?.status === 'DELAYED' ? 'Daily Change' : 'Simulated Change'}
                    </th>
                    <th className="px-4 py-3 font-semibold">Status &amp; Provenance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {quotes.map((inst) => {
                    const selected = inst.symbol === selectedSymbol;
                    return (
                      <tr
                        key={inst.instrumentId}
                        onClick={() => loadInstrument(inst.symbol, simulateStale)}
                        className={`cursor-pointer hover:bg-slate-50 ${
                          selected ? 'bg-indigo-50/50' : ''
                        }`}
                      >
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{inst.symbol}</p>
                          <p className="text-xs text-slate-500">{inst.instrumentId}</p>
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-700">
                          {inst.exchange}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          ₹{inst.price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums ${
                            inst.changePct >= 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {inst.changePct >= 0 ? '+' : ''}
                          {inst.changePct.toFixed(2)}%
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusPill
                              label={inst.status === 'DELAYED' ? 'DELAYED (~15M)' : inst.status}
                              variant="demo"
                            />
                            <span className="text-[11px] text-slate-500">{inst.provider}</span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                            {inst.eventTimestamp}
                          </p>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
