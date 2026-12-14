import { describe, expect, it } from 'vitest';
import { MockMarketDataProvider } from '@/modules/market-data/mock-provider';
import { MarketDataError } from '@/modules/market-data/provider';
import {
  computeATR,
  computeBollingerBands,
  computeEMA,
  computeIndicatorBundle,
  computeMACD,
  computeRSI,
  computeSMA,
} from '@/modules/technical-analysis/indicators';

describe('Phase 3 Unit — MockMarketDataProvider, Provenance & Deterministic Indicators', () => {
  const provider = new MockMarketDataProvider();

  it('computes deterministic SMA, EMA, RSI, MACD, Bollinger Bands, and ATR accurately', () => {
    const closes = [10, 12, 14, 16, 18];
    expect(computeSMA(closes, 3)).toEqual([null, null, 12, 14, 16]);
    expect(computeEMA(closes, 3)).toEqual([null, null, 12, 14, 16]);
    expect(computeRSI(closes, 3)).toEqual([null, null, null, 100, 100]);
    expect(computeRSI([18, 16, 14, 12, 10], 3)).toEqual([null, null, null, 0, 0]);

    const bb = computeBollingerBands([10, 12, 14], 3, 2);
    expect(bb[2]?.middle).toBe(12);
    expect(bb[2]?.upper).toBeCloseTo(15.266, 3);
    expect(bb[2]?.lower).toBeCloseTo(8.734, 3);

    const atr = computeATR(
      [
        { time: '2026-01-01', open: 10, high: 12, low: 10, close: 11, volume: 100 },
        { time: '2026-01-02', open: 11, high: 15, low: 11, close: 14, volume: 100 },
        { time: '2026-01-03', open: 14, high: 16, low: 13, close: 15, volume: 100 },
      ],
      2,
    );
    expect(atr[2]).toBe(3.5);

    const longCloses = Array.from({ length: 40 }, (_, i) => 100 + i * 1.5);
    const macd = computeMACD(longCloses, 12, 26, 9);
    const lastMacd = macd[macd.length - 1];
    expect(lastMacd?.macd).not.toBeNull();
    expect(lastMacd?.signal).not.toBeNull();
    expect(lastMacd?.histogram).not.toBeNull();
  });

  it('carries full provenance, skips Indian holidays, and tracks corporate actions', async () => {
    const resolved = await provider.resolveInstrument('RELIANCE.NS');
    expect(resolved.instrumentId).toBe('SIM-NSE-RELIANCE');

    const series = await provider.getOHLCV('RELIANCE', { barsCount: 90 });
    expect(series.status).toBe('SIMULATED');
    expect(series.currency).toBe('INR');
    expect(series.exchange).toBe('NSE');
    expect(series.adjustedForCorporateActions).toBe(true);
    expect(series.corporateActions[0]?.type).toBe('SPLIT');
    expect(series.skippedHolidays.length).toBeGreaterThan(0);

    // Ensure weekends and holidays do not appear in bars
    const barDates = new Set(series.bars.map((b) => b.time));
    for (const holiday of series.skippedHolidays) {
      expect(barDates.has(holiday)).toBe(false);
    }
  });

  it('flags stale market data, missing candle gaps, and unmapped symbols fail-closed', async () => {
    await expect(provider.resolveInstrument('UNKNOWN_TICKER')).rejects.toBeInstanceOf(
      MarketDataError,
    );

    const staleSeries = await provider.getOHLCV('TCS', {
      barsCount: 40,
      simulateStale: true,
      simulateMissingGap: true,
    });
    expect(staleSeries.isStale).toBe(true);
    expect(staleSeries.stalenessReason).toContain('exceeds threshold');
    expect(staleSeries.missingCandleDates).toHaveLength(1);
    expect(staleSeries.warnings.some((w) => /STALE DATA WARNING/i.test(w))).toBe(true);
    expect(staleSeries.warnings.some((w) => /MISSING CANDLE GAP/i.test(w))).toBe(true);

    const bundle = computeIndicatorBundle(staleSeries);
    expect(bundle.isStale).toBe(true);
    expect(bundle.warnings.some((w) => /STALE DATA WARNING/i.test(w))).toBe(true);
  });
});
