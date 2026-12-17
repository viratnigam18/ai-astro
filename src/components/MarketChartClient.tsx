'use client';

import React, { useEffect, useRef } from 'react';
import {
  CandlestickSeries,
  ColorType,
  LineSeries,
  createChart,
  type IChartApi,
} from 'lightweight-charts';
import type { OHLCVSeries } from '@/modules/market-data/schemas';
import type { IndicatorBundleResult } from '@/modules/technical-analysis/indicators';
import { StatusPill } from './StatusPill';

export function MarketChartClient({
  series,
  indicators,
  showSma = true,
  showBollinger = true,
}: {
  series: OHLCVSeries;
  indicators: IndicatorBundleResult;
  showSma?: boolean;
  showBollinger?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const chart: IChartApi = createChart(container, {
      width: container.clientWidth,
      height: 360,
      layout: {
        background: { type: ColorType.Solid, color: '#ffffff' },
        textColor: '#334155',
      },
      grid: {
        vertLines: { color: '#f1f5f9' },
        horzLines: { color: '#f1f5f9' },
      },
      rightPriceScale: {
        borderColor: '#e2e8f0',
      },
      timeScale: {
        borderColor: '#e2e8f0',
      },
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#059669',
      downColor: '#dc2626',
      borderVisible: false,
      wickUpColor: '#059669',
      wickDownColor: '#dc2626',
    });

    candleSeries.setData(
      series.bars.map((b) => ({
        time: b.time,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
      })),
    );

    if (showSma) {
      const smaLine = chart.addSeries(LineSeries, {
        color: '#4f46e5',
        lineWidth: 2,
        title: `SMA(${indicators.parameters.smaPeriod})`,
      });
      const smaData = series.bars
        .map((b, i) => {
          const val = indicators.series.sma[i];
          return val !== null && val !== undefined ? { time: b.time, value: val } : null;
        })
        .filter((d): d is { time: string; value: number } => d !== null);
      smaLine.setData(smaData);
    }

    if (showBollinger) {
      const upperLine = chart.addSeries(LineSeries, {
        color: '#d97706',
        lineWidth: 1,
        title: 'BB Upper',
      });
      const lowerLine = chart.addSeries(LineSeries, {
        color: '#d97706',
        lineWidth: 1,
        title: 'BB Lower',
      });
      const upperData = series.bars
        .map((b, i) => {
          const v = indicators.series.bollinger[i]?.upper;
          return v !== null && v !== undefined ? { time: b.time, value: v } : null;
        })
        .filter((d): d is { time: string; value: number } => d !== null);
      const lowerData = series.bars
        .map((b, i) => {
          const v = indicators.series.bollinger[i]?.lower;
          return v !== null && v !== undefined ? { time: b.time, value: v } : null;
        })
        .filter((d): d is { time: string; value: number } => d !== null);
      upperLine.setData(upperData);
      lowerLine.setData(lowerData);
    }

    chart.timeScale().fitContent();

    const handleResize = () => {
      if (containerRef.current) {
        chart.applyOptions({ width: containerRef.current.clientWidth });
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, [series, indicators, showSma, showBollinger]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {series.symbol} ({series.exchange}) — 1D{' '}
            {series.status === 'DELAYED' ? 'Delayed Prototype' : 'Synthetic'} Candlesticks
          </h3>
          <p className="text-xs text-slate-500 tabular-nums">
            Provider: {series.provider} • Currency: {series.currency} • Event:{' '}
            {series.eventTimestamp}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <StatusPill
            label={series.status === 'DELAYED' ? 'DELAYED (~15M PROTOTYPE)' : series.status}
            variant="demo"
          />
          {series.isStale && <StatusPill label="STALE DATA" variant="not-live" />}
          {series.adjustedForCorporateActions && (
            <StatusPill label="CORP ACTION ADJUSTED" variant="info" />
          )}
        </div>
      </div>

      <div ref={containerRef} className="w-full" aria-label={`${series.symbol} simulated chart`} />

      {series.corporateActions.length > 0 && (
        <div className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50/70 p-2.5 text-xs text-indigo-900">
          {series.corporateActions.map((ca) => (
            <p key={`${ca.date}-${ca.type}`}>
              <strong>
                {ca.date} ({ca.type}):
              </strong>{' '}
              {ca.description}
            </p>
          ))}
        </div>
      )}

      {series.warnings.length > 0 && (
        <div className="mt-3 space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
          {series.warnings.map((w, idx) => (
            <p key={idx}>{w}</p>
          ))}
        </div>
      )}
    </div>
  );
}
