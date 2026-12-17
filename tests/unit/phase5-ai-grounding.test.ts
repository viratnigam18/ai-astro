import { describe, expect, it } from 'vitest';
import { MockAIExplanationProvider } from '@/modules/ai-explanations/mock-provider';
import { AIExplanationError } from '@/modules/ai-explanations/provider';
import { PROMPT_VERSION_V1, type GroundedAIContext } from '@/modules/ai-explanations/schemas';
import { validateGroundedExplanation } from '@/modules/ai-explanations/validator';

describe('Phase 5 Unit — Grounded AI Explanations & Hallucination Rejection', () => {
  const baseContext: GroundedAIContext = {
    promptVersion: PROMPT_VERSION_V1,
    market: {
      instrumentId: 'SIM-NSE-RELIANCE',
      symbol: 'RELIANCE',
      exchange: 'NSE',
      currency: 'INR',
      status: 'SIMULATED',
      provider: 'MockMarketDataProvider',
      eventTimestamp: '2026-12-09T15:30:00Z',
      isStale: false,
      missingCandleCount: 0,
      latestClose: 1312.4,
      sma: 1298.5,
      ema: 1301.2,
      rsi: 54.8,
      atr: 18.4,
      smaPeriod: 20,
      emaPeriod: 20,
      rsiPeriod: 14,
      atrPeriod: 14,
    },
    astrology: {
      calculationId: 'calc-1',
      engineName: 'MockAstrologyProvider',
      engineVersion: '2.0.0-mock',
      isMock: true,
      ayanamsa: 'lahiri',
      houseSystem: 'whole_sign',
      ascendantSign: 'Vrishabha (Taurus)',
      sunSign: 'Mesha (Aries)',
      moonSign: 'Karka (Cancer)',
      calculatedAt: '2026-12-09T15:30:00Z',
    },
  };

  it('validates grounded MockAIExplanationProvider responses', async () => {
    const provider = new MockAIExplanationProvider();
    const out = await provider.explain(baseContext);
    const validated = validateGroundedExplanation(baseContext, out);
    expect(validated.dataQualityFlags.isSimulatedMarket).toBe(true);
    expect(validated.dataQualityFlags.isMockAstrology).toBe(true);
  });

  it('rejects hallucinated stock prices, target returns, buy/sell commands, and planetary degrees', async () => {
    const provider = new MockAIExplanationProvider();
    const valid = await provider.explain(baseContext);

    // 1. Invented price
    expect(() =>
      validateGroundedExplanation(baseContext, {
        ...valid,
        summary: 'RELIANCE traded near INR 9876.50 with strong momentum on SIMULATED feed.',
      }),
    ).toThrow(AIExplanationError);

    // 2. Price target / Buy recommendation
    expect(() =>
      validateGroundedExplanation(baseContext, {
        ...valid,
        summary: 'RELIANCE close is INR 1312.40; Buy now with target price INR 1312.40.',
      }),
    ).toThrow(AIExplanationError);

    // 3. Invented planetary degree
    expect(() =>
      validateGroundedExplanation(baseContext, {
        ...valid,
        summary: 'RELIANCE close is INR 1312.40 and Mars sits at 142.5° in Leo.',
      }),
    ).toThrow(AIExplanationError);

    // 4. Birth date PII leak
    expect(() =>
      validateGroundedExplanation(baseContext, {
        ...valid,
        summary: 'Born on 1994-05-14 with RELIANCE close INR 1312.40.',
      }),
    ).toThrow(AIExplanationError);
  });

  it('rejects responses that hide STALE or SIMULATED status', async () => {
    const staleContext: GroundedAIContext = {
      ...baseContext,
      market: { ...baseContext.market, isStale: true },
    };
    const provider = new MockAIExplanationProvider();
    const validForStale = await provider.explain(staleContext);

    expect(() =>
      validateGroundedExplanation(staleContext, {
        ...validForStale,
        limitationsAndCaveats: ['Market data is simulated only.'],
        dataQualityFlags: { ...validForStale.dataQualityFlags, isStaleMarket: false },
      }),
    ).toThrow(/STALE/);
  });

  it('requires explicit disclosure when market status is DELAYED prototype data', async () => {
    const delayedContext: GroundedAIContext = {
      ...baseContext,
      market: {
        ...baseContext.market,
        status: 'DELAYED',
        provider: 'YahooFinanceDelayedPrototype',
      },
    };
    const provider = new MockAIExplanationProvider();
    const validForDelayed = await provider.explain(delayedContext);
    expect(() => validateGroundedExplanation(delayedContext, validForDelayed)).not.toThrow();

    expect(() =>
      validateGroundedExplanation(delayedContext, {
        ...validForDelayed,
        limitationsAndCaveats: ['Educational summary only.'],
      }),
    ).toThrow(/DELAYED/);
  });
});
