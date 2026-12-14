'use client';

import React, { useState } from 'react';
import { AlertTriangle, Calculator, History } from 'lucide-react';
import type { AstrologyCalculationResult, AstrologySettings } from '@/modules/astrology/schemas';
import { StatusPill } from './StatusPill';
import { useHydrated } from './useHydrated';

export interface CalculationHistorySummary {
  id: string;
  engineName: string;
  engineVersion: string;
  calculatedAt: string;
  inputSnapshotHash: string;
  output: AstrologyCalculationResult;
}

export function AstrologyWorkbenchClient({
  hasBirthProfile,
  initialHistory,
}: {
  hasBirthProfile: boolean;
  initialHistory: CalculationHistorySummary[];
}) {
  const hydrated = useHydrated();
  const [settings, setSettings] = useState<AstrologySettings>({
    zodiacType: 'sidereal',
    ayanamsa: 'lahiri',
    houseSystem: 'whole_sign',
    nodeType: 'true',
  });
  const [history, setHistory] = useState<CalculationHistorySummary[]>(initialHistory);
  const [activeCalc, setActiveCalc] = useState<AstrologyCalculationResult | null>(
    initialHistory[0]?.output ?? null,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCalculate() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/astrology/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      const data = (await res.json()) as {
        id?: string;
        calculation?: AstrologyCalculationResult;
        error?: string;
      };
      if (!res.ok || !data.calculation) {
        setError(data.error ?? 'Failed to calculate chart.');
        return;
      }

      const calc = data.calculation;
      setActiveCalc(calc);
      setHistory((prev) => [
        {
          id: data.id ?? calc.inputSnapshotHash,
          engineName: calc.engineName,
          engineVersion: calc.engineVersion,
          calculatedAt: calc.calculatedAt,
          inputSnapshotHash: calc.inputSnapshotHash,
          output: calc,
        },
        ...prev.slice(0, 14),
      ]);
    } catch {
      setError('Network error while calculating chart.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Settings & Trigger Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Calculation Conventions &amp; Reproducible Engine
            </h2>
            <p className="text-xs text-slate-600">
              Every run records engine version, ayanamsa, house system, node type, UTC offset, and
              an immutable SHA-256 input snapshot hash.
            </p>
          </div>
          <StatusPill label="MOCK ENGINE (LICENCE GATED)" variant="demo" />
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-4">
          <div>
            <label htmlFor="zodiacType" className="block text-xs font-medium text-slate-700">
              Zodiac Type
            </label>
            <select
              id="zodiacType"
              value={settings.zodiacType}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  zodiacType: e.target.value as AstrologySettings['zodiacType'],
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="sidereal">Sidereal (Vedic)</option>
              <option value="tropical">Tropical (Western)</option>
            </select>
          </div>

          <div>
            <label htmlFor="ayanamsa" className="block text-xs font-medium text-slate-700">
              Ayanamsa
            </label>
            <select
              id="ayanamsa"
              value={settings.ayanamsa}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  ayanamsa: e.target.value as AstrologySettings['ayanamsa'],
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="lahiri">Lahiri (Chitra Paksha)</option>
              <option value="kp">KP (Krishnamurti)</option>
              <option value="raman">B.V. Raman</option>
              <option value="true_citra">True Citra</option>
            </select>
          </div>

          <div>
            <label htmlFor="houseSystem" className="block text-xs font-medium text-slate-700">
              House System
            </label>
            <select
              id="houseSystem"
              value={settings.houseSystem}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  houseSystem: e.target.value as AstrologySettings['houseSystem'],
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="whole_sign">Whole Sign (Rashi Bhava)</option>
              <option value="sripati">Sripati</option>
              <option value="placidus">Placidus</option>
              <option value="equal">Equal House</option>
            </select>
          </div>

          <div>
            <label htmlFor="nodeType" className="block text-xs font-medium text-slate-700">
              Lunar Nodes (Rahu/Ketu)
            </label>
            <select
              id="nodeType"
              value={settings.nodeType}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  nodeType: e.target.value as AstrologySettings['nodeType'],
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="true">True Node</option>
              <option value="mean">Mean Node</option>
            </select>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!hydrated || !hasBirthProfile || loading}
            onClick={handleCalculate}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Calculator className="h-4 w-4" />
            {loading ? 'Calculating...' : 'Calculate & Persist Chart'}
          </button>
          {!hasBirthProfile && (
            <span className="text-xs text-amber-800">
              Save your birth profile below first before running calculations.
            </span>
          )}
        </div>
      </section>

      {/* Active Result Table */}
      {activeCalc && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Computed Chart Snapshot ({activeCalc.settings.ayanamsa.toUpperCase()} /{' '}
                {activeCalc.settings.houseSystem})
              </h3>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                Engine: {activeCalc.engineName} ({activeCalc.engineVersion}) • UTC:{' '}
                {activeCalc.resolvedUtcIso} (offset {activeCalc.timezoneOffsetMinutes}m) • Ayanamsa:{' '}
                {activeCalc.ayanamsaOffsetDeg}&deg;
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                Snapshot SHA-256: {activeCalc.inputSnapshotHash.slice(0, 24)}...
              </p>
            </div>
            <StatusPill
              label={activeCalc.isMock ? 'MOCK DETERMINISTIC' : 'EPHEMERIS'}
              variant="demo"
            />
          </div>

          {activeCalc.warnings.length > 0 && (
            <div className="mt-4 space-y-1.5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              {activeCalc.warnings.map((w, idx) => (
                <p key={idx} className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{w}</span>
                </p>
              ))}
            </div>
          )}

          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
            {activeCalc.ascendant ? (
              <p className="text-slate-800">
                <strong>Lagna (Ascendant):</strong> {activeCalc.ascendant.signName} at{' '}
                <span className="font-mono tabular-nums">
                  {activeCalc.ascendant.degreeInSign.toFixed(2)}&deg;
                </span>{' '}
                ({activeCalc.ascendant.nakshatra} Pada {activeCalc.ascendant.pada})
              </p>
            ) : (
              <p className="text-amber-800">
                <strong>Lagna (Ascendant):</strong> Omitted because birth time is marked unknown.
              </p>
            )}
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Graha / Body</th>
                  <th className="py-2 pr-3 font-semibold">Rashi (Sign)</th>
                  <th className="py-2 pr-3 font-semibold text-right">Deg in Sign</th>
                  <th className="py-2 pr-3 font-semibold">Nakshatra / Pada</th>
                  <th className="py-2 pr-3 font-semibold text-right">House</th>
                  <th className="py-2 font-semibold">Motion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeCalc.planets.map((p) => (
                  <tr key={p.body}>
                    <td className="py-2 pr-3 font-semibold text-slate-900">{p.body}</td>
                    <td className="py-2 pr-3 text-slate-700">{p.signName}</td>
                    <td className="py-2 pr-3 text-right font-mono tabular-nums">
                      {p.degreeInSign.toFixed(2)}&deg;
                    </td>
                    <td className="py-2 pr-3 text-slate-700">
                      {p.nakshatra} ({p.pada})
                    </td>
                    <td className="py-2 pr-3 text-right font-mono tabular-nums">
                      {p.house ?? '—'}
                    </td>
                    <td className="py-2">
                      {p.retrograde ? (
                        <StatusPill label="Retrograde (R)" variant="info" />
                      ) : (
                        <span className="text-slate-500">Direct</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Calculation History */}
      {history.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-900">Saved Calculation Snapshots</h3>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {history.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveCalc(item.output)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs hover:bg-slate-100"
              >
                <span className="font-semibold text-slate-800">
                  {item.output.settings.ayanamsa} / {item.output.settings.houseSystem}
                </span>
                <span className="ml-2 text-slate-500 tabular-nums">
                  {new Date(item.calculatedAt).toLocaleString()}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
