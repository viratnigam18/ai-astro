'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Bot, AlertTriangle } from 'lucide-react';
import type { ValidatedAIExplanation } from '@/modules/ai-explanations/schemas';
import type { MarketInstrument, OHLCVSeries } from '@/modules/market-data/schemas';
import type { IndicatorBundleResult } from '@/modules/technical-analysis/indicators';
import { MarketChartClient } from './MarketChartClient';
import { StatusPill } from './StatusPill';
import { useHydrated } from './useHydrated';

export function IndicatorsWorkbenchClient({
  isAuthenticated,
  instruments,
  initialSeries,
  initialIndicators,
}: {
  isAuthenticated: boolean;
  instruments: MarketInstrument[];
  initialSeries: OHLCVSeries;
  initialIndicators: IndicatorBundleResult;
}) {
  const hydrated = useHydrated();
  const [symbol, setSymbol] = useState(initialSeries.symbol);
  const [smaPeriod, setSmaPeriod] = useState(initialIndicators.parameters.smaPeriod);
  const [emaPeriod, setEmaPeriod] = useState(initialIndicators.parameters.emaPeriod);
  const [rsiPeriod, setRsiPeriod] = useState(initialIndicators.parameters.rsiPeriod);
  const [series, setSeries] = useState(initialSeries);
  const [indicators, setIndicators] = useState(initialIndicators);
  const [loading, setLoading] = useState(false);

  const [aiExplanation, setAiExplanation] = useState<ValidatedAIExplanation | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  async function handleExplain() {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbol, includeAstrologySummary: true }),
      });
      const data = (await res.json()) as {
        explanation?: ValidatedAIExplanation;
        error?: string;
      };
      if (!res.ok || !data.explanation) {
        setAiError(data.error ?? 'Failed to generate grounded explanation.');
        return;
      }
      setAiExplanation(data.explanation);
    } catch {
      setAiError('Network error generating explanation.');
    } finally {
      setAiLoading(false);
    }
  }

  async function handleCompute(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        symbol,
        smaPeriod: String(smaPeriod),
        emaPeriod: String(emaPeriod),
        rsiPeriod: String(rsiPeriod),
      });
      const res = await fetch(`/api/markets/analysis?${qs.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as {
          series: OHLCVSeries;
          indicators: IndicatorBundleResult;
        };
        setSeries(data.series);
        setIndicators(data.indicators);
      }
    } finally {
      setLoading(false);
    }
  }

  const latest = indicators.latest;

  return (
    <div className="space-y-6">
      <form
        method="get"
        onSubmit={handleCompute}
        className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-5"
      >
        <div>
          <label htmlFor="indSymbol" className="block text-xs font-medium text-slate-700">
            {series.status === 'DELAYED' ? 'India Instrument (Delayed)' : 'Synthetic Instrument'}
          </label>
          <select
            id="indSymbol"
            value={symbol}
            onChange={(e) => setSymbol(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {instruments.map((inst) => (
              <option key={inst.instrumentId} value={inst.symbol}>
                {inst.symbol} ({inst.exchange})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="smaPeriod" className="block text-xs font-medium text-slate-700">
            SMA Period
          </label>
          <input
            id="smaPeriod"
            type="number"
            min={2}
            max={100}
            value={smaPeriod}
            onChange={(e) => setSmaPeriod(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
          />
        </div>

        <div>
          <label htmlFor="emaPeriod" className="block text-xs font-medium text-slate-700">
            EMA Period
          </label>
          <input
            id="emaPeriod"
            type="number"
            min={2}
            max={100}
            value={emaPeriod}
            onChange={(e) => setEmaPeriod(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
          />
        </div>

        <div>
          <label htmlFor="rsiPeriod" className="block text-xs font-medium text-slate-700">
            RSI Period
          </label>
          <input
            id="rsiPeriod"
            type="number"
            min={2}
            max={50}
            value={rsiPeriod}
            onChange={(e) => setRsiPeriod(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
          />
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {loading ? 'Computing...' : 'Compute Indicators'}
          </button>
        </div>
      </form>

      <MarketChartClient series={series} indicators={indicators} />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          {
            title: `SMA (${indicators.parameters.smaPeriod}) & EMA (${indicators.parameters.emaPeriod})`,
            value: `SMA ₹${latest.sma?.toFixed(2) ?? '—'} • EMA ₹${latest.ema?.toFixed(2) ?? '—'}`,
            note: indicators.educationalNotes[0],
          },
          {
            title: `RSI (${indicators.parameters.rsiPeriod})`,
            value: latest.rsi !== null ? latest.rsi.toFixed(2) : '—',
            note: indicators.educationalNotes[1],
          },
          {
            title: `MACD (${indicators.parameters.macdFast},${indicators.parameters.macdSlow},${indicators.parameters.macdSignal})`,
            value:
              latest.macd?.macd !== null && latest.macd?.macd !== undefined
                ? `${latest.macd.macd.toFixed(2)} (Sig ${latest.macd.signal?.toFixed(2) ?? '—'})`
                : '—',
            note: indicators.educationalNotes[2],
          },
          {
            title: `Bollinger Bands (${indicators.parameters.bollingerPeriod}, ${indicators.parameters.bollingerStdDev}σ)`,
            value:
              latest.bollinger?.upper !== null && latest.bollinger?.upper !== undefined
                ? `₹${latest.bollinger.lower?.toFixed(2)} – ₹${latest.bollinger.upper.toFixed(2)}`
                : '—',
            note: indicators.educationalNotes[3],
          },
          {
            title: `ATR (${indicators.parameters.atrPeriod})`,
            value: latest.atr !== null ? `₹${latest.atr.toFixed(2)}` : '—',
            note: indicators.educationalNotes[4],
          },
          {
            title: 'Provenance & Limitations',
            value: `${indicators.dataStatus} • ${series.bars.length} bars`,
            note: 'Educational statistical summaries only. Never interpret indicators as standalone buy/sell advice.',
          },
        ].map((card) => (
          <article
            key={card.title}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {card.title}
              </h3>
              <StatusPill label="EDUCATIONAL" variant="info" />
            </div>
            <p className="mt-2 font-mono text-base font-bold text-slate-900 tabular-nums">
              {card.value}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">{card.note}</p>
          </article>
        ))}
      </section>

      {/* Grounded AI Explanation Panel */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <Bot className="h-5 w-5 text-indigo-700" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Grounded AI Explanation (Non-Autonomous)
              </h2>
              <p className="text-xs text-slate-600">
                Explains strictly validated JSON metrics with zero birth PII, zero broker tools, and
                automated anti-hallucination guards.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusPill label="GROUNDED / NO TOOLS" variant="info" />
            {isAuthenticated ? (
              <button
                type="button"
                disabled={!hydrated || aiLoading}
                onClick={handleExplain}
                className="rounded-lg bg-indigo-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-600 disabled:opacity-50"
              >
                {aiLoading ? 'Validating Explanation...' : `Explain ${symbol} Metrics`}
              </button>
            ) : (
              <Link
                href="/login"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Sign in to run explainer
              </Link>
            )}
          </div>
        </div>

        {aiError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{aiError}</span>
          </div>
        )}

        {aiExplanation && (
          <div className="mt-4 space-y-4">
            <p className="text-sm leading-relaxed text-slate-800">{aiExplanation.summary}</p>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {aiExplanation.observedFacts.map((fact) => (
                <div
                  key={fact.label}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                >
                  <p className="font-semibold text-slate-500">{fact.label}</p>
                  <p className="mt-1 font-mono font-bold text-slate-900">{fact.value}</p>
                  <p className="mt-1 text-[10px] text-slate-400 tabular-nums">
                    Source: {fact.sourceTimestamp}
                  </p>
                </div>
              ))}
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <p className="font-semibold">Limitations &amp; Data Quality Caveats</p>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                {aiExplanation.limitationsAndCaveats.map((lim, i) => (
                  <li key={i}>{lim}</li>
                ))}
              </ul>
            </div>

            <p className="text-[11px] text-slate-500">
              {aiExplanation.complianceNotice} (Model: {aiExplanation.modelId} • Prompt:{' '}
              {aiExplanation.promptVersion})
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
