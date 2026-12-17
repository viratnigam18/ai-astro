import {
  INDIA_INSTRUMENT_FIXTURES,
  INDIAN_MARKET_HOLIDAYS,
  resolveFixtureEntry,
  round2,
  type IndiaInstrumentFixture,
} from './catalog';
import { MockMarketDataProvider } from './mock-provider';
import { MarketDataError, type MarketDataProvider, type MarketDataQueryOptions } from './provider';
import type { MarketInstrument, MarketQuote, OHLCVBar, OHLCVSeries } from './schemas';

interface YahooChartMeta {
  currency?: string;
  symbol?: string;
  regularMarketTime?: number;
  regularMarketPrice?: number;
  fulldayChange?: number;
  regularMarketDayHigh?: number;
  regularMarketDayLow?: number;
  regularMarketVolume?: number;
  chartPreviousClose?: number;
}

interface YahooChartResult {
  meta?: YahooChartMeta;
  timestamp?: number[];
  indicators?: {
    quote?: Array<{
      open?: Array<number | null>;
      high?: Array<number | null>;
      low?: Array<number | null>;
      close?: Array<number | null>;
      volume?: Array<number | null>;
    }>;
  };
}

interface YahooChartResponse {
  chart?: {
    result?: YahooChartResult[] | null;
    error?: { code?: string; description?: string } | null;
  };
}

export interface IndiaMarketStalenessResult {
  isStale: boolean;
  stalenessReason: string | null;
  closedSessionNote: string | null;
}

interface CacheEntry {
  expiresAt: number;
  series: OHLCVSeries;
}

export interface YahooProviderOptions {
  fetchFn?: typeof fetch;
  fallbackProvider?: MarketDataProvider;
  disableCache?: boolean;
  quoteCacheTtlMs?: number;
  seriesCacheTtlMs?: number;
  timeoutMs?: number;
}

const IST_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const IST_PARTS_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Kolkata',
  weekday: 'short',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function formatIstDate(ms: number): string {
  return IST_DATE_FORMATTER.format(new Date(ms));
}

function getIstClockInfo(ms: number): {
  isoDate: string;
  displayIst: string;
  isWeekend: boolean;
  minutesSinceMidnight: number;
} {
  const parts = IST_PARTS_FORMATTER.formatToParts(new Date(ms));
  const lookup = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const weekday = lookup('weekday');
  const year = lookup('year');
  const month = lookup('month');
  const day = lookup('day');
  const hourRaw = Number(lookup('hour'));
  const hour = hourRaw === 24 ? 0 : hourRaw;
  const minute = Number(lookup('minute'));

  return {
    isoDate: `${year}-${month}-${day}`,
    displayIst: `${year}-${month}-${day} ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} IST`,
    isWeekend: weekday === 'Sat' || weekday === 'Sun',
    minutesSinceMidnight: hour * 60 + minute,
  };
}

/**
 * Computes staleness against Indian NSE/BSE trading hours (09:30-15:45 IST, allowing 15m feed delay).
 * Outside market hours, allows practicing against the latest trading close for up to 96 hours
 * (spanning long weekends) while rejecting genuinely outdated or simulated-stale quotes.
 */
export function computeIndiaMarketStaleness(params: {
  eventMs: number;
  fetchedMs: number;
  maxStalenessMinutes?: number;
  simulateStale?: boolean;
}): IndiaMarketStalenessResult {
  const maxStalenessMinutes = params.maxStalenessMinutes ?? 60;
  if (params.simulateStale) {
    return {
      isStale: true,
      stalenessReason: `Quote/bar age exceeds threshold (${maxStalenessMinutes}m) — simulated stale fixture requested.`,
      closedSessionNote: null,
    };
  }

  const ageMs = Math.max(0, params.fetchedMs - params.eventMs);
  const fetchedClock = getIstClockInfo(params.fetchedMs);
  const eventClock = getIstClockInfo(params.eventMs);
  const inTradingSession =
    !fetchedClock.isWeekend &&
    !INDIAN_MARKET_HOLIDAYS.has(fetchedClock.isoDate) &&
    fetchedClock.minutesSinceMidnight >= 9 * 60 + 30 &&
    fetchedClock.minutesSinceMidnight <= 15 * 60 + 45;

  if (inTradingSession) {
    const maxAgeMs = maxStalenessMinutes * 60_000;
    if (ageMs > maxAgeMs) {
      return {
        isStale: true,
        stalenessReason: `Quote/bar age (${Math.round(ageMs / 60_000)}m) exceeds threshold (${maxStalenessMinutes}m).`,
        closedSessionNote: null,
      };
    }
    return { isStale: false, stalenessReason: null, closedSessionNote: null };
  }

  const afterHoursToleranceMs = 96 * 60 * 60_000;
  if (ageMs > afterHoursToleranceMs) {
    return {
      isStale: true,
      stalenessReason: `Delayed quote age (${Math.round(ageMs / 3_600_000)}h) exceeds 96h after-hours tolerance.`,
      closedSessionNote: null,
    };
  }

  return {
    isStale: false,
    stalenessReason: null,
    closedSessionNote: `NSE/BSE session closed; using latest close (${eventClock.displayIst}) for paper-trading practice.`,
  };
}

function selectYahooRange(barsCount: number): '3mo' | '1y' | '2y' {
  if (barsCount <= 45) return '3mo';
  if (barsCount <= 190) return '1y';
  return '2y';
}

function computeSkippedHolidaysBetween(startDate: string, endDate: string): string[] {
  return [...INDIAN_MARKET_HOLIDAYS].filter((d) => d >= startDate && d <= endDate).sort();
}

export class YahooDelayedMarketDataProvider implements MarketDataProvider {
  public readonly providerName = 'YahooFinanceDelayedPrototype (~15m Delayed NSE/BSE)';
  public readonly isSimulated = false;

  private readonly fetchFn: typeof fetch;
  private readonly fallbackProvider: MarketDataProvider;
  private readonly disableCache: boolean;
  private readonly quoteCacheTtlMs: number;
  private readonly seriesCacheTtlMs: number;
  private readonly timeoutMs: number;
  private readonly cache = new Map<string, CacheEntry>();
  private readonly inFlight = new Map<string, Promise<OHLCVSeries>>();

  constructor(options: YahooProviderOptions = {}) {
    this.fetchFn = options.fetchFn ?? ((...args) => globalThis.fetch(...args));
    this.fallbackProvider = options.fallbackProvider ?? new MockMarketDataProvider();
    this.disableCache = options.disableCache ?? false;
    this.quoteCacheTtlMs = options.quoteCacheTtlMs ?? 60_000;
    this.seriesCacheTtlMs = options.seriesCacheTtlMs ?? 300_000;
    this.timeoutMs = options.timeoutMs ?? 4500;
  }

  async listInstruments(): Promise<MarketInstrument[]> {
    return INDIA_INSTRUMENT_FIXTURES.map((f) => ({
      ...f.instrument,
      name: `${f.officialName} (Delayed Prototype)`,
      isSynthetic: false,
    }));
  }

  async resolveInstrument(symbolOrId: string): Promise<MarketInstrument> {
    const fixture = resolveFixtureEntry(symbolOrId, 'YahooFinanceDelayedPrototype');
    return {
      ...fixture.instrument,
      name: `${fixture.officialName} (Delayed Prototype)`,
      isSynthetic: false,
    };
  }

  private async fetchYahooChart(
    yahooSymbol: string,
    range: '3mo' | '1y' | '2y',
  ): Promise<{ meta: YahooChartMeta; bars: OHLCVBar[]; latestBarTimeSec: number }> {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?range=${range}&interval=1d`;
    const response = await this.fetchFn(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; AstroTradePrototype/1.0)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (!response.ok) {
      throw new Error(`Yahoo Finance returned HTTP ${response.status} for ${yahooSymbol}.`);
    }

    const payload = (await response.json()) as YahooChartResponse;
    if (payload.chart?.error) {
      throw new Error(
        `Yahoo Finance chart error for ${yahooSymbol}: ${payload.chart.error.description ?? payload.chart.error.code ?? 'unknown error'}`,
      );
    }

    const result = payload.chart?.result?.[0];
    const meta = result?.meta;
    const timestamps = result?.timestamp ?? [];
    const quote = result?.indicators?.quote?.[0];
    if (!result || !meta || !quote || timestamps.length === 0) {
      throw new Error(`Yahoo Finance returned empty chart data for ${yahooSymbol}.`);
    }

    const barMap = new Map<string, { bar: OHLCVBar; tsSec: number }>();
    for (let i = 0; i < timestamps.length; i++) {
      const tsSec = timestamps[i];
      const open = quote.open?.[i];
      const high = quote.high?.[i];
      const low = quote.low?.[i];
      const close = quote.close?.[i];
      const volume = quote.volume?.[i];

      if (
        tsSec === undefined ||
        open === null ||
        open === undefined ||
        high === null ||
        high === undefined ||
        low === null ||
        low === undefined ||
        close === null ||
        close === undefined ||
        !Number.isFinite(open) ||
        !Number.isFinite(high) ||
        !Number.isFinite(low) ||
        !Number.isFinite(close) ||
        close <= 0
      ) {
        continue;
      }

      const dateStr = formatIstDate(tsSec * 1000);
      barMap.set(dateStr, {
        tsSec,
        bar: {
          time: dateStr,
          open: round2(open),
          high: round2(high),
          low: round2(low),
          close: round2(close),
          volume:
            typeof volume === 'number' && Number.isFinite(volume) && volume > 0
              ? Math.round(volume)
              : 0,
        },
      });
    }

    const sorted = [...barMap.values()].sort((a, b) => a.bar.time.localeCompare(b.bar.time));
    const latestEntry = sorted[sorted.length - 1];
    if (!latestEntry) {
      throw new Error(`No valid OHLCV bars parsed for ${yahooSymbol}.`);
    }

    return {
      meta,
      bars: sorted.map((s) => s.bar),
      latestBarTimeSec: latestEntry.tsSec,
    };
  }

  private async loadRawYahooSeries(
    fixture: IndiaInstrumentFixture,
    barsCount: number,
  ): Promise<{
    meta: YahooChartMeta;
    bars: OHLCVBar[];
    latestBarTimeSec: number;
    fallbackTickerNote: string | null;
  }> {
    const range = selectYahooRange(barsCount);
    const primary = await this.fetchYahooChart(fixture.yahooSymbol, range);

    if (fixture.yahooFallbackSymbol && primary.bars.length < Math.min(15, barsCount)) {
      const secondary = await this.fetchYahooChart(fixture.yahooFallbackSymbol, range);
      if (secondary.bars.length > primary.bars.length) {
        return {
          ...secondary,
          fallbackTickerNote: `Sparse daily history on ${fixture.yahooSymbol} (${primary.bars.length} bar); using ${fixture.yahooFallbackSymbol} (${secondary.bars.length} bars) for indicator continuity.`,
        };
      }
    }

    return { ...primary, fallbackTickerNote: null };
  }

  private applyQueryOptions(
    baseSeries: OHLCVSeries,
    barsCount: number,
    options: MarketDataQueryOptions,
  ): OHLCVSeries {
    const slicedBars = baseSeries.bars.slice(-barsCount);
    const missingCandleDates: string[] = [];
    let finalBars = slicedBars;

    if (options.simulateMissingGap && slicedBars.length > 10) {
      const gapIndex = Math.floor(slicedBars.length / 2);
      const removed = slicedBars[gapIndex];
      if (removed) {
        missingCandleDates.push(removed.time);
      }
      finalBars = slicedBars.filter((_, idx) => idx !== gapIndex);
    }

    const fetchedTimestamp = options.referenceTimeIso ?? new Date().toISOString();
    const fetchedMs = Date.parse(fetchedTimestamp);
    const eventTimestamp = options.simulateStale
      ? '2026-11-01T10:00:00Z'
      : baseSeries.eventTimestamp;
    const eventMs = Date.parse(eventTimestamp);

    const staleness = computeIndiaMarketStaleness({
      eventMs,
      fetchedMs,
      maxStalenessMinutes: options.maxStalenessMinutes,
      simulateStale: options.simulateStale,
    });

    const warnings = baseSeries.warnings.filter(
      (w) =>
        !w.startsWith('STALE DATA WARNING:') &&
        !w.startsWith('MISSING CANDLE GAP:') &&
        !w.startsWith('NSE/BSE session closed;'),
    );
    if (staleness.closedSessionNote) {
      warnings.push(staleness.closedSessionNote);
    }
    if (staleness.isStale && staleness.stalenessReason) {
      warnings.push(`STALE DATA WARNING: ${staleness.stalenessReason}`);
    }
    if (missingCandleDates.length > 0) {
      warnings.push(
        `MISSING CANDLE GAP: Missing bars detected for ${missingCandleDates.join(', ')}.`,
      );
    }

    return {
      ...baseSeries,
      fetchedTimestamp,
      eventTimestamp,
      isStale: staleness.isStale,
      stalenessReason: staleness.stalenessReason,
      missingCandleDates,
      warnings,
      bars: finalBars,
    };
  }

  async getOHLCV(symbolOrId: string, options: MarketDataQueryOptions = {}): Promise<OHLCVSeries> {
    const fixture = resolveFixtureEntry(symbolOrId, 'YahooFinanceDelayedPrototype');
    const barsCount = Math.min(Math.max(options.barsCount ?? 90, 5), 250);
    const range = selectYahooRange(barsCount);
    const cacheKey = `${fixture.instrument.instrumentId}:${range}`;
    const ttlMs = barsCount <= 45 ? this.quoteCacheTtlMs : this.seriesCacheTtlMs;

    if (!this.disableCache && !options.simulateStale && !options.simulateMissingGap) {
      const cached = this.cache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now() && cached.series.bars.length >= barsCount) {
        return this.applyQueryOptions(cached.series, barsCount, options);
      }
    }

    try {
      let pending = !this.disableCache ? this.inFlight.get(cacheKey) : undefined;
      if (!pending) {
        pending = (async () => {
          const raw = await this.loadRawYahooSeries(fixture, barsCount);
          const nowIso = new Date().toISOString();
          const eventMs =
            typeof raw.meta.regularMarketTime === 'number' &&
            Number.isFinite(raw.meta.regularMarketTime)
              ? raw.meta.regularMarketTime * 1000
              : raw.latestBarTimeSec * 1000;
          const eventTimestamp = new Date(eventMs).toISOString();

          const startDate = raw.bars[0]?.time ?? formatIstDate(eventMs);
          const endDate = raw.bars[raw.bars.length - 1]?.time ?? formatIstDate(eventMs);
          const skippedHolidays = computeSkippedHolidaysBetween(startDate, endDate);

          // Sync the latest bar close/range with Yahoo regularMarket meta when same IST trading day
          const syncedBars = raw.bars.map((bar, idx) => {
            if (idx !== raw.bars.length - 1 || formatIstDate(eventMs) !== bar.time) {
              return bar;
            }
            const mPrice = raw.meta.regularMarketPrice;
            const mHigh = raw.meta.regularMarketDayHigh;
            const mLow = raw.meta.regularMarketDayLow;
            const mVol = raw.meta.regularMarketVolume;
            return {
              ...bar,
              close:
                typeof mPrice === 'number' && Number.isFinite(mPrice) && mPrice > 0
                  ? round2(mPrice)
                  : bar.close,
              high:
                typeof mHigh === 'number' && Number.isFinite(mHigh) && mHigh > 0
                  ? round2(Math.max(bar.high, mHigh))
                  : bar.high,
              low:
                typeof mLow === 'number' && Number.isFinite(mLow) && mLow > 0
                  ? round2(Math.min(bar.low, mLow))
                  : bar.low,
              volume:
                typeof mVol === 'number' && Number.isFinite(mVol) && mVol > 0
                  ? Math.round(mVol)
                  : bar.volume,
            };
          });

          const warnings: string[] = [
            'PROTOTYPE DELAYED FEED (~15m delayed NSE/BSE quotes via unofficial Yahoo Finance endpoint): For private development & paper-trading practice only. Connect TrueData commercial API before public launch.',
          ];
          if (raw.fallbackTickerNote) {
            warnings.push(raw.fallbackTickerNote);
          }

          const baseSeries: OHLCVSeries = {
            provider: this.providerName,
            exchange: fixture.instrument.exchange,
            instrumentId: fixture.instrument.instrumentId,
            symbol: fixture.instrument.symbol,
            interval: '1D',
            status: 'DELAYED',
            currency: 'INR',
            eventTimestamp,
            fetchedTimestamp: nowIso,
            isStale: false,
            stalenessReason: null,
            adjustedForCorporateActions: false,
            corporateActions: [],
            skippedHolidays,
            missingCandleDates: [],
            warnings,
            bars: syncedBars,
          };

          if (!this.disableCache) {
            if (this.cache.size >= 48) {
              const oldestKey = this.cache.keys().next().value;
              if (oldestKey) this.cache.delete(oldestKey);
            }
            this.cache.set(cacheKey, { expiresAt: Date.now() + ttlMs, series: baseSeries });
          }

          return baseSeries;
        })().finally(() => {
          if (!this.disableCache) {
            this.inFlight.delete(cacheKey);
          }
        });

        if (!this.disableCache) {
          this.inFlight.set(cacheKey, pending);
        }
      }

      const baseSeries = await pending;

      if (baseSeries.bars.length < 5) {
        throw new Error(
          `Insufficient delayed OHLCV bars (${baseSeries.bars.length}) for ${fixture.instrument.symbol}.`,
        );
      }

      return this.applyQueryOptions(baseSeries, barsCount, options);
    } catch (error) {
      if (!this.disableCache) {
        this.inFlight.delete(cacheKey);
      }
      if (error instanceof MarketDataError && error.statusCode === 404) {
        throw error;
      }

      const fallbackSeries = await this.fallbackProvider.getOHLCV(symbolOrId, options);
      const reason = error instanceof Error ? error.message : 'Delayed feed unavailable';
      return {
        ...fallbackSeries,
        warnings: [
          `PROTOTYPE FALLBACK: Delayed NSE/BSE feed unavailable (${reason}); automatically fell back to deterministic MockMarketDataProvider.`,
          ...fallbackSeries.warnings,
        ],
      };
    }
  }

  async getQuote(symbolOrId: string, options: MarketDataQueryOptions = {}): Promise<MarketQuote> {
    const series = await this.getOHLCV(symbolOrId, { ...options, barsCount: 30 });
    const latest = series.bars[series.bars.length - 1];
    const prev = series.bars[series.bars.length - 2];
    if (!latest || !prev) {
      return this.fallbackProvider.getQuote(symbolOrId, options);
    }

    const change = round2(latest.close - prev.close);
    const changePct = prev.close > 0 ? round2((change / prev.close) * 100) : 0;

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
