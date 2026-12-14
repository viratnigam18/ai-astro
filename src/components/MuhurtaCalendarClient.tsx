'use client';

import React, { useState } from 'react';
import { RefreshCw, AlertTriangle } from 'lucide-react';
import type { MuhurtaEvaluationResult } from '@/modules/muhurta/rules';
import { StatusPill } from './StatusPill';
import { useHydrated } from './useHydrated';

export function MuhurtaCalendarClient({
  initialEvaluation,
}: {
  initialEvaluation: MuhurtaEvaluationResult;
}) {
  const hydrated = useHydrated();
  const [date, setDate] = useState(initialEvaluation.date);
  const [timezone, setTimezone] = useState(initialEvaluation.timezone);
  const [latitude, setLatitude] = useState(String(initialEvaluation.latitude));
  const [longitude, setLongitude] = useState(String(initialEvaluation.longitude));
  const [ruleSetVersion, setRuleSetVersion] = useState(initialEvaluation.ruleSetVersion);
  const [evaluation, setEvaluation] = useState<MuhurtaEvaluationResult>(initialEvaluation);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleEvaluate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        date,
        timezone,
        latitude,
        longitude,
        ruleSetVersion,
      });
      const res = await fetch(`/api/muhurta?${qs.toString()}`);
      const data = (await res.json()) as {
        evaluation?: MuhurtaEvaluationResult;
        error?: string;
      };
      if (!res.ok || !data.evaluation) {
        setError(data.error ?? 'Failed to evaluate Muhurat rules.');
        return;
      }
      setEvaluation(data.evaluation);
    } catch {
      setError('Network error evaluating Muhurat schedule.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        method="get"
        onSubmit={handleEvaluate}
        className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-6"
      >
        <div>
          <label htmlFor="muhurtaDate" className="block text-xs font-medium text-slate-700">
            Date
          </label>
          <input
            id="muhurtaDate"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
          />
        </div>

        <div>
          <label htmlFor="muhurtaTz" className="block text-xs font-medium text-slate-700">
            IANA Timezone
          </label>
          <input
            id="muhurtaTz"
            type="text"
            required
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="muhurtaLat" className="block text-xs font-medium text-slate-700">
            Latitude
          </label>
          <input
            id="muhurtaLat"
            type="number"
            step="0.0001"
            required
            value={latitude}
            onChange={(e) => setLatitude(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
          />
        </div>

        <div>
          <label htmlFor="muhurtaLon" className="block text-xs font-medium text-slate-700">
            Longitude
          </label>
          <input
            id="muhurtaLon"
            type="number"
            step="0.0001"
            required
            value={longitude}
            onChange={(e) => setLongitude(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
          />
        </div>

        <div>
          <label htmlFor="muhurtaRule" className="block text-xs font-medium text-slate-700">
            Rule Version
          </label>
          <select
            id="muhurtaRule"
            value={ruleSetVersion}
            onChange={(e) => setRuleSetVersion(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="v1.1.0-extended-choghadiya">v1.1.0 (+ Choghadiya)</option>
            <option value="v1.0.0-standard-panchang">v1.0.0 (Standard Panchang)</option>
          </select>
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={!hydrated || loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw className="h-4 w-4" />
            {loading ? 'Evaluating...' : 'Evaluate Day'}
          </button>
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {evaluation.weekdayName}, {evaluation.date} — {evaluation.ruleSetName}
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Solar Sunrise: <strong className="tabular-nums">{evaluation.sunriseLocal}</strong> •
              Sunset: <strong className="tabular-nums">{evaluation.sunsetLocal}</strong> (
              {evaluation.timezone})
            </p>
            <p className="mt-1 text-xs text-slate-500">{evaluation.ruleSetRationale}</p>
          </div>
          <StatusPill label={evaluation.ruleSetVersion} variant="info" />
        </div>

        {evaluation.warnings.length > 0 && (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            {evaluation.warnings.map((w, i) => (
              <p key={i}>{w}</p>
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        {evaluation.windows.map((win) => (
          <article
            key={win.id}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900">{win.name}</h3>
              <StatusPill
                label={win.category}
                variant={
                  win.category === 'Auspicious'
                    ? 'verified'
                    : win.category === 'Inauspicious'
                      ? 'not-live'
                      : 'disabled'
                }
              />
            </div>
            <p className="mt-2 font-mono text-sm font-semibold text-indigo-800 tabular-nums">
              {win.startTimeLocal} – {win.endTimeLocal} ({evaluation.timezone})
            </p>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">{win.rationale}</p>
            <p className="mt-3 text-[11px] text-slate-400">Rule version: {win.ruleVersion}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
