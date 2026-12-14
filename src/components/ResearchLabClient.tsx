'use client';

import React, { useState } from 'react';
import { FlaskConical, AlertTriangle } from 'lucide-react';
import type { ExperimentEvaluationMetrics, FeatureGroup } from '@/modules/research-lab/engine';
import { StatusPill } from './StatusPill';
import { useHydrated } from './useHydrated';

export interface ResearchItemSummary {
  id: string;
  title: string;
  hypothesis: string;
  featureGroup: FeatureGroup;
  datasetVersion: string;
  ruleVersion: string;
  codeVersion: string;
  metrics: ExperimentEvaluationMetrics | null;
}

export function ResearchLabClient({ initialItems }: { initialItems: ResearchItemSummary[] }) {
  const hydrated = useHydrated();
  const [items, setItems] = useState<ResearchItemSummary[]>(initialItems);
  const [title, setTitle] = useState('Lunar Phase vs Short-Term Synthetic Drift Test');
  const [hypothesis, setHypothesis] = useState(
    'Evaluate out-of-sample return, drawdown, and transaction-cost drag vs Buy & Hold without look-ahead bias.',
  );
  const [symbol, setSymbol] = useState('NIFTY50');
  const [featureGroup, setFeatureGroup] = useState<FeatureGroup>('combined');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRun(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRunning(true);
    setError(null);
    try {
      const res = await fetch('/api/research/experiments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, hypothesis, symbol, featureGroup }),
      });
      const data = (await res.json()) as {
        error?: string;
        experiment?: {
          id: string;
          title: string;
          hypothesis: string;
          featureGroup: FeatureGroup;
          datasetVersion: string;
          ruleVersion: string;
          codeVersion: string;
        };
        metrics?: ExperimentEvaluationMetrics;
      };
      if (!res.ok || !data.experiment || !data.metrics) {
        setError(data.error ?? 'Experiment execution failed.');
        return;
      }
      setItems((prev) => [
        {
          id: data.experiment!.id,
          title: data.experiment!.title,
          hypothesis: data.experiment!.hypothesis,
          featureGroup: data.experiment!.featureGroup,
          datasetVersion: data.experiment!.datasetVersion,
          ruleVersion: data.experiment!.ruleVersion,
          codeVersion: data.experiment!.codeVersion,
          metrics: data.metrics!,
        },
        ...prev,
      ]);
    } catch {
      setError('Network error running experiment.');
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        method="post"
        onSubmit={handleRun}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            New Walk-Forward Experiment Run
          </h2>
          <StatusPill label="EXPERIMENTAL AND NOT VALIDATED" variant="not-live" />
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

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="expTitle" className="block text-xs font-medium text-slate-700">
              Experiment Title
            </label>
            <input
              id="expTitle"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="expFeature" className="block text-xs font-medium text-slate-700">
              Feature Group
            </label>
            <select
              id="expFeature"
              value={featureGroup}
              onChange={(e) => setFeatureGroup(e.target.value as FeatureGroup)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="astrology_only">Astrology-Only Features</option>
              <option value="market_only">Market-Only Indicators</option>
              <option value="combined">Combined Features</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <div className="sm:col-span-3">
            <label htmlFor="expHypothesis" className="block text-xs font-medium text-slate-700">
              Pre-Registered Hypothesis
            </label>
            <input
              id="expHypothesis"
              type="text"
              required
              value={hypothesis}
              onChange={(e) => setHypothesis(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="expSymbol" className="block text-xs font-medium text-slate-700">
              Synthetic Instrument
            </label>
            <select
              id="expSymbol"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="NIFTY50">NIFTY50</option>
              <option value="RELIANCE">RELIANCE</option>
              <option value="TCS">TCS</option>
              <option value="HDFCBANK">HDFCBANK</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={!hydrated || running}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          <FlaskConical className="h-4 w-4" />
          {running ? 'Running Walk-Forward Folds...' : 'Run Out-of-Sample Experiment'}
        </button>
      </form>

      {items.map((item) => {
        const m = item.metrics;
        return (
          <article
            key={item.id}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-0.5 text-xs text-slate-600">{item.hypothesis}</p>
                <p className="mt-1 font-mono text-[11px] text-slate-400">
                  Group: {item.featureGroup} • Dataset: {item.datasetVersion} • Code:{' '}
                  {item.codeVersion}
                </p>
              </div>
              <StatusPill label="EXPERIMENTAL AND NOT VALIDATED" variant="not-live" />
            </div>

            {m && (
              <>
                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="rounded-lg bg-slate-50 p-3 text-xs">
                    <p className="text-slate-500">Net vs Gross Return</p>
                    <p className="mt-1 font-mono font-bold text-slate-900 tabular-nums">
                      {m.netReturnPct}% (gross {m.grossReturnPct}%)
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3 text-xs">
                    <p className="text-slate-500">Buy &amp; Hold Baseline</p>
                    <p className="mt-1 font-mono font-bold text-slate-900 tabular-nums">
                      {m.baselineBuyHoldReturnPct}% (excess {m.excessVsBuyHoldPct}%)
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3 text-xs">
                    <p className="text-slate-500">Max Drawdown / Ann. Vol</p>
                    <p className="mt-1 font-mono font-bold text-slate-900 tabular-nums">
                      -{m.maxDrawdownPct}% / {m.annualizedVolPct}%
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3 text-xs">
                    <p className="text-slate-500">Sample Size &amp; 95% CI</p>
                    <p className="mt-1 font-mono font-bold text-slate-900 tabular-nums">
                      {m.tradeCount} trades ({m.outOfSampleBars} bars) • ±{m.uncertainty95CiBps}bps
                    </p>
                  </div>
                </div>

                {m.warnings.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    {m.warnings.map((w, idx) => (
                      <p key={idx}>{w}</p>
                    ))}
                  </div>
                )}
              </>
            )}
          </article>
        );
      })}
    </div>
  );
}
