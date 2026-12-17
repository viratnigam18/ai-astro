import type { AIExplanationProvider } from './provider';
import { PROMPT_VERSION_V1, type GroundedAIContext, type ValidatedAIExplanation } from './schemas';

/**
 * Deterministic grounded template explainer for local/MVP use.
 * Produces explanations strictly from validated structured JSON without fabricating values.
 */
export class MockAIExplanationProvider implements AIExplanationProvider {
  public readonly providerName = 'MockAIExplanationProvider';
  public readonly modelId = 'deterministic-grounded-template-v1';

  async explain(context: GroundedAIContext): Promise<ValidatedAIExplanation> {
    const { market, astrology } = context;

    const observedFacts: ValidatedAIExplanation['observedFacts'] = [
      {
        label: 'Instrument & Feed Status',
        value: `${market.symbol} (${market.exchange}) — ${market.status}`,
        sourceTimestamp: market.eventTimestamp,
      },
      {
        label: 'Latest Close',
        value:
          market.latestClose !== null
            ? `INR ${market.latestClose.toFixed(2)}`
            : 'Missing / unavailable',
        sourceTimestamp: market.eventTimestamp,
      },
    ];

    if (market.sma !== null) {
      observedFacts.push({
        label: `SMA (${market.smaPeriod})`,
        value: `INR ${market.sma.toFixed(2)}`,
        sourceTimestamp: market.eventTimestamp,
      });
    }
    if (market.ema !== null) {
      observedFacts.push({
        label: `EMA (${market.emaPeriod})`,
        value: `INR ${market.ema.toFixed(2)}`,
        sourceTimestamp: market.eventTimestamp,
      });
    }
    if (market.rsi !== null) {
      observedFacts.push({
        label: `RSI (${market.rsiPeriod})`,
        value: market.rsi.toFixed(2),
        sourceTimestamp: market.eventTimestamp,
      });
    }
    if (market.atr !== null) {
      observedFacts.push({
        label: `ATR (${market.atrPeriod})`,
        value: `INR ${market.atr.toFixed(2)}`,
        sourceTimestamp: market.eventTimestamp,
      });
    }
    if (astrology) {
      observedFacts.push({
        label: 'Astrology Profile Summary',
        value: `Sun ${astrology.sunSign}, Moon ${astrology.moonSign} (${astrology.ayanamsa}/${astrology.houseSystem})`,
        sourceTimestamp: astrology.calculatedAt,
      });
    }

    const limitationsAndCaveats: string[] = [];
    if (market.status === 'SIMULATED') {
      limitationsAndCaveats.push(
        'Market data is SIMULATED synthetic fixture data; do not treat these values as live NSE/BSE prices.',
      );
    } else if (market.status === 'DELAYED') {
      limitationsAndCaveats.push(
        'Market data uses a DELAYED (~15m) prototype feed; do not treat these values as live exchange execution prices.',
      );
    }
    if (market.isStale) {
      limitationsAndCaveats.push(
        'Market timestamps are STALE; indicator values may not reflect current market conditions.',
      );
    }
    if (market.missingCandleCount > 0) {
      limitationsAndCaveats.push(
        `Historical series reports ${market.missingCandleCount} missing candle(s), which can distort moving averages.`,
      );
    }
    if (astrology?.isMock) {
      limitationsAndCaveats.push(
        'Astrology coordinates come from the deterministic MOCK engine (real ephemeris is licence-gated).',
      );
    }
    if (market.latestClose === null || market.rsi === null) {
      limitationsAndCaveats.push(
        'One or more indicator values are missing or have insufficient history to compute.',
      );
    }
    limitationsAndCaveats.push(
      'Statistical indicators describe past price series only and do not imply future returns or constitute a trade recommendation.',
    );

    const priceSnippet =
      market.latestClose !== null ? `INR ${market.latestClose.toFixed(2)}` : 'unavailable';
    const rsiSnippet = market.rsi !== null ? `${market.rsi.toFixed(2)}` : 'unavailable';
    const astroSnippet = astrology
      ? ` Optional sanitized Vedic snapshot (${astrology.ayanamsa}, ${astrology.isMock ? 'mock' : 'ephemeris'}) lists Sun in ${astrology.sunSign} and Moon in ${astrology.moonSign}.`
      : '';

    const feedDescriptor =
      market.status === 'SIMULATED'
        ? `${market.status} synthetic data`
        : market.status === 'DELAYED'
          ? `${market.status} prototype data`
          : `${market.status} data`;

    const summary =
      `For ${market.symbol} (${market.exchange}) using ${feedDescriptor}, the latest close is ${priceSnippet} and RSI(${market.rsiPeriod}) is ${rsiSnippet}.${astroSnippet} ${
        market.isStale ? 'Warning: the supplied market snapshot is marked stale.' : ''
      }`.trim();

    return {
      promptVersion: context.promptVersion || PROMPT_VERSION_V1,
      modelId: this.modelId,
      summary,
      observedFacts,
      limitationsAndCaveats,
      dataQualityFlags: {
        isSimulatedMarket: market.status === 'SIMULATED',
        isStaleMarket: market.isStale,
        isMockAstrology: Boolean(astrology?.isMock),
        hasMissingCandles: market.missingCandleCount > 0,
      },
      complianceNotice:
        'Educational explanation of supplied structured outputs only; not investment advice, price prediction, or an executable trade instruction.',
    };
  }
}
