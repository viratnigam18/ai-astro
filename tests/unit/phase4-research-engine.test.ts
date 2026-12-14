import { describe, expect, it } from 'vitest';
import { MockMarketDataProvider } from '@/modules/market-data/mock-provider';
import { runWalkForwardExperiment } from '@/modules/research-lab/engine';

describe('Phase 4 Unit — Walk-Forward Research Lab (Zero Look-Ahead & Cost Model)', () => {
  it('avoids look-ahead bias: altering later bars does not change earlier out-of-sample folds', async () => {
    const provider = new MockMarketDataProvider();
    const series = await provider.getOHLCV('NIFTY50', { barsCount: 150 });
    const barsA = series.bars.map((b) => ({ ...b }));
    const barsB = series.bars.map((b, idx) =>
      idx >= 110 ? { ...b, close: b.close * 1.4, high: b.high * 1.4 } : { ...b },
    );

    const common = {
      featureGroup: 'combined' as const,
      costModel: { brokerageBps: 5, sttAndTaxesBps: 10, slippageAndSpreadBps: 10 },
      splitConfig: { folds: 3, warmupBars: 20 },
    };

    const resA = runWalkForwardExperiment({ bars: barsA, ...common });
    const resB = runWalkForwardExperiment({ bars: barsB, ...common });

    expect(resA.label).toBe('EXPERIMENTAL AND NOT VALIDATED');
    expect(resA.folds[0]).toEqual(resB.folds[0]);
    expect(resA.folds[1]).toEqual(resB.folds[1]);
    expect(resA.folds[2]).not.toEqual(resB.folds[2]);
  });

  it('compares astrology_only, market_only, and combined with cost drag, drawdown, and uncertainty', async () => {
    const provider = new MockMarketDataProvider();
    const series = await provider.getOHLCV('RELIANCE', { barsCount: 160 });

    const marketOnly = runWalkForwardExperiment({
      bars: series.bars,
      featureGroup: 'market_only',
      costModel: { brokerageBps: 10, sttAndTaxesBps: 15, slippageAndSpreadBps: 10 },
      splitConfig: { folds: 3, warmupBars: 20 },
    });

    const astroOnly = runWalkForwardExperiment({
      bars: series.bars,
      featureGroup: 'astrology_only',
      costModel: { brokerageBps: 10, sttAndTaxesBps: 15, slippageAndSpreadBps: 10 },
      splitConfig: { folds: 3, warmupBars: 20 },
    });

    expect(marketOnly.tradeCount).toBeGreaterThan(0);
    expect(marketOnly.totalCostDragPct).toBeGreaterThan(0);
    expect(marketOnly.maxDrawdownPct).toBeGreaterThanOrEqual(0);
    expect(marketOnly.uncertainty95CiBps).toBeGreaterThan(0);
    expect(astroOnly.outOfSampleBars).toBe(marketOnly.outOfSampleBars);
  });
});
