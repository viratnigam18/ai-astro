import {
  INDIA_INSTRUMENT_FIXTURES,
  INDIAN_MARKET_HOLIDAYS,
  resolveFixtureEntry,
  round2,
} from './catalog';
import { MarketDataError, type MarketDataProvider, type MarketDataQueryOptions } from './provider';
import type { MarketInstrument, MarketQuote, OHLCVBar, OHLCVSeries } from './schemas';

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateTradingCalendarDates(
  endDateStr: string,
  count: number,
): {
  dates: string[];
  skippedHolidays: string[];
} {
  const [y, m, d] = endDateStr.split('-').map(Number);
  let cursor = new Date(Date.UTC(y ?? 2026, (m ?? 12) - 1, d ?? 9));
  const dates: string[] = [];
  const skippedHolidays: string[] = [];

  while (dates.length < count) {
    const dayOfWeek = cursor.getUTCDay();
    const iso = cursor.toISOString().slice(0, 10);
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      if (INDIAN_MARKET_HOLIDAYS.has(iso)) {
        skippedHolidays.push(iso);
      } else {
        dates.push(iso);
      }
    }
    cursor = new Date(cursor.getTime() - 86400000);
  }

  return {
    dates: dates.reverse(),
    skippedHolidays: skippedHolidays.reverse(),
  };
}

export class MockMarketDataProvider implements MarketDataProvider {
  public readonly providerName = 'MockMarketDataProvider (Deterministic Seeded Fixtures)';
  public readonly isSimulated = true;

  async listInstruments(): Promise<MarketInstrument[]> {
    return INDIA_INSTRUMENT_FIXTURES.map((f) => f.instrument);
  }

  async resolveInstrument(symbolOrId: string): Promise<MarketInstrument> {
    return resolveFixtureEntry(symbolOrId, 'MockMarketDataProvider').instrument;
  }

  async getOHLCV(symbolOrId: string, options: MarketDataQueryOptions = {}): Promise<OHLCVSeries> {
    const fixture = resolveFixtureEntry(symbolOrId, 'MockMarketDataProvider');
    const instrument = fixture.instrument;

    const barsCount = Math.min(Math.max(options.barsCount ?? 90, 5), 250);
    const anchorDate = '2026-12-09';
    const { dates, skippedHolidays } = generateTradingCalendarDates(anchorDate, barsCount);

    const rng = mulberry32(fixture.seed);
    let price = fixture.basePrice;
    const allBars: OHLCVBar[] = [];

    for (const date of dates) {
      const drift = (rng() - 0.485) * 2 * fixture.dailyVolatility;
      const open = round2(price * (1 + (rng() - 0.5) * 0.004));
      const close = round2(Math.max(10, open * (1 + drift)));
      const rangePad = Math.max(open, close) * fixture.dailyVolatility * (0.35 + rng() * 0.65);
      const high = round2(Math.max(open, close) + rangePad);
      const low = round2(Math.max(1, Math.min(open, close) - rangePad * 0.9));
      const volume = Math.round(fixture.baseVolume * (0.65 + rng() * 0.75));

      allBars.push({ time: date, open, high, low, close, volume });
      price = close;
    }

    const missingCandleDates: string[] = [];
    let bars = allBars;
    if (options.simulateMissingGap && allBars.length > 10) {
      const gapIndex = Math.floor(allBars.length / 2);
      const removed = allBars[gapIndex];
      if (removed) {
        missingCandleDates.push(removed.time);
      }
      bars = allBars.filter((_, idx) => idx !== gapIndex);
    }

    const fetchedTimestamp = options.referenceTimeIso ?? new Date().toISOString();
    // Synthetic close timestamp or forced stale timestamp for negative tests
    const eventTimestamp = options.simulateStale
      ? '2026-11-01T10:00:00Z'
      : new Date(Date.parse(fetchedTimestamp) - 60_000).toISOString();

    const maxStalenessMs = (options.maxStalenessMinutes ?? 60) * 60_000;
    const ageMs = Date.parse(fetchedTimestamp) - Date.parse(eventTimestamp);
    const isStale = Boolean(options.simulateStale || ageMs > maxStalenessMs);
    const stalenessReason = isStale
      ? `Quote/bar age (${Math.round(ageMs / 60000)}m) exceeds threshold (${options.maxStalenessMinutes ?? 60}m).`
      : null;

    const warnings: string[] = [
      'DEMO / SIMULATED DATA: Prices and volumes are deterministic synthetic fixtures, not live NSE/BSE exchange feeds.',
    ];
    if (isStale) {
      warnings.push(`STALE DATA WARNING: ${stalenessReason}`);
    }
    if (missingCandleDates.length > 0) {
      warnings.push(
        `MISSING CANDLE GAP: Missing bars detected for ${missingCandleDates.join(', ')}.`,
      );
    }

    return {
      provider: this.providerName,
      exchange: instrument.exchange,
      instrumentId: instrument.instrumentId,
      symbol: instrument.symbol,
      interval: '1D',
      status: 'SIMULATED',
      currency: 'INR',
      eventTimestamp,
      fetchedTimestamp,
      isStale,
      stalenessReason,
      adjustedForCorporateActions: fixture.corporateActions.length > 0,
      corporateActions: fixture.corporateActions,
      skippedHolidays,
      missingCandleDates,
      warnings,
      bars,
    };
  }

  async getQuote(symbolOrId: string, options: MarketDataQueryOptions = {}): Promise<MarketQuote> {
    const series = await this.getOHLCV(symbolOrId, { ...options, barsCount: 30 });
    const latest = series.bars[series.bars.length - 1];
    const prev = series.bars[series.bars.length - 2];
    if (!latest || !prev) {
      throw new MarketDataError('Insufficient synthetic bars to build quote.', 400);
    }

    const change = round2(latest.close - prev.close);
    const changePct = round2((change / prev.close) * 100);

    return {
      provider: series.provider,
      exchange: series.exchange,
      instrumentId: series.instrumentId,
      symbol: series.symbol,
      eventTimestamp: series.eventTimestamp,
      fetchedTimestamp: series.fetchedTimestamp,
      status: series.status,
      currency: series.currency,
      price: latest.close,
      open: latest.open,
      high: latest.high,
      low: latest.low,
      previousClose: prev.close,
      change,
      changePct,
      volume: latest.volume,
      isStale: series.isStale,
      stalenessReason: series.stalenessReason,
    };
  }
}
