import { describe, expect, it, vi } from 'vitest';
import { MarketDataError } from '@/modules/market-data/provider';
import {
  YahooDelayedMarketDataProvider,
  computeIndiaMarketStaleness,
} from '@/modules/market-data/yahoo-provider';

function buildYahooChartJson(params: {
  symbol: string;
  barCount: number;
  regularMarketTimeSec: number;
  regularMarketPrice: number;
  chartPreviousClose?: number;
  baseClose?: number;
}) {
  const timestamps: number[] = [];
  const opens: number[] = [];
  const highs: number[] = [];
  const lows: number[] = [];
  const closes: number[] = [];
  const volumes: number[] = [];

  // Start barCount trading days before regularMarketTimeSec (stepping weekdays roughly)
  const startMs = Date.UTC(2026, 9, 1, 3, 45, 0);
  let cursorMs = startMs;
  for (let i = 0; i < params.barCount; i++) {
    while (new Date(cursorMs).getUTCDay() === 0 || new Date(cursorMs).getUTCDay() === 6) {
      cursorMs += 86_400_000;
    }
    const tsSec =
      i === params.barCount - 1 ? params.regularMarketTimeSec : Math.floor(cursorMs / 1000);
    const close =
      i === params.barCount - 1
        ? params.regularMarketPrice
        : i === params.barCount - 2
          ? params.regularMarketPrice - 12.5
          : (params.baseClose ?? 1200) + i * 2;
    timestamps.push(tsSec);
    opens.push(close - 4);
    highs.push(close + 8);
    lows.push(close - 9);
    closes.push(close);
    volumes.push(1_000_000 + i * 1000);
    cursorMs += 86_400_000;
  }

  return {
    chart: {
      result: [
        {
          meta: {
            currency: 'INR',
            symbol: params.symbol,
            regularMarketTime: params.regularMarketTimeSec,
            regularMarketPrice: params.regularMarketPrice,
            chartPreviousClose: params.chartPreviousClose ?? 999.99,
          },
          timestamp: timestamps,
          indicators: {
            quote: [{ open: opens, high: highs, low: lows, close: closes, volume: volumes }],
          },
        },
      ],
      error: null,
    },
  };
}

describe('Phase 3 Unit — YahooDelayedMarketDataProvider & India Market Hours Staleness', () => {
  it('parses delayed NSE quotes using penultimate bar previousClose (not chartPreviousClose) and caches repeats', async () => {
    const regularMarketTimeSec = Math.floor(Date.parse('2026-12-17T10:09:34Z') / 1000); // 15:39:34 IST
    const fetchSpy = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify(
          buildYahooChartJson({
            symbol: 'RELIANCE.NS',
            barCount: 35,
            regularMarketTimeSec,
            regularMarketPrice: 1244.0,
            chartPreviousClose: 950.0, // Multi-month anchor should be ignored for daily delta
          }),
        ),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const provider = new YahooDelayedMarketDataProvider({ fetchFn: fetchSpy });

    const q1 = await provider.getQuote('RELIANCE', {
      referenceTimeIso: '2026-12-17T17:30:00Z', // 23:00 IST (after market close)
    });
    const q2 = await provider.getQuote('SIM-NSE-RELIANCE', {
      referenceTimeIso: '2026-12-17T17:35:00Z',
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(q1.status).toBe('DELAYED');
    expect(q1.currency).toBe('INR');
    expect(q1.price).toBe(1244.0);
    expect(q1.previousClose).toBe(1231.5);
    expect(q1.change).toBe(12.5);
    expect(q1.isStale).toBe(false);
    expect(q2.price).toBe(1244.0);
  });

  it('falls back from sparse INFY.BO history to INFY.NS for full indicator bars', async () => {
    const marketSec = Math.floor(Date.parse('2026-12-17T10:15:00Z') / 1000);
    const fetchSpy = vi.fn<typeof fetch>().mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('INFY.BO')) {
        return new Response(
          JSON.stringify(
            buildYahooChartJson({
              symbol: 'INFY.BO',
              barCount: 1,
              regularMarketTimeSec: marketSec,
              regularMarketPrice: 1097.8,
            }),
          ),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify(
          buildYahooChartJson({
            symbol: 'INFY.NS',
            barCount: 40,
            regularMarketTimeSec: marketSec,
            regularMarketPrice: 1095.2,
          }),
        ),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    const provider = new YahooDelayedMarketDataProvider({ fetchFn: fetchSpy, disableCache: true });
    const series = await provider.getOHLCV('INFY', {
      barsCount: 30,
      referenceTimeIso: '2026-12-17T17:00:00Z',
    });

    expect(series.instrumentId).toBe('SIM-BSE-INFY');
    expect(series.status).toBe('DELAYED');
    expect(series.bars).toHaveLength(30);
    expect(series.warnings.some((w) => w.includes('INFY.NS'))).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('evaluates NSE market-hours staleness accurately while allowing latest session close after hours', () => {
    const close339Ist = Date.parse('2026-12-17T10:09:00Z'); // 15:39 IST Thursday
    // Same evening at 23:15 IST -> allowed for after-hours paper trading
    const eveningSameDay = computeIndiaMarketStaleness({
      eventMs: close339Ist,
      fetchedMs: Date.parse('2026-12-17T17:45:00Z'),
    });
    expect(eveningSameDay.isStale).toBe(false);
    expect(eveningSameDay.closedSessionNote).toContain('NSE/BSE session closed');

    // During trading hours (13:30 IST Thursday) with a 2-hour-old quote -> marked stale
    const staleIntraday = computeIndiaMarketStaleness({
      eventMs: Date.parse('2026-12-17T06:00:00Z'), // 11:30 IST
      fetchedMs: Date.parse('2026-12-17T08:00:00Z'), // 13:30 IST
    });
    expect(staleIntraday.isStale).toBe(true);
    expect(staleIntraday.stalenessReason).toContain('exceeds threshold');

    // Older than 96h even outside session -> marked stale
    const ancientQuote = computeIndiaMarketStaleness({
      eventMs: Date.parse('2026-12-10T10:00:00Z'),
      fetchedMs: Date.parse('2026-12-17T17:45:00Z'),
    });
    expect(ancientQuote.isStale).toBe(true);

    // Explicit simulateStale flag always forces stale
    const forced = computeIndiaMarketStaleness({
      eventMs: close339Ist,
      fetchedMs: close339Ist + 60_000,
      simulateStale: true,
    });
    expect(forced.isStale).toBe(true);
  });

  it('automatically falls back to MockMarketDataProvider on upstream failure and keeps unknown symbols fail-closed', async () => {
    const failingFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('upstream error', { status: 500 }));
    const provider = new YahooDelayedMarketDataProvider({
      fetchFn: failingFetch,
      disableCache: true,
    });

    await expect(provider.resolveInstrument('UNKNOWN_XYZ')).rejects.toBeInstanceOf(MarketDataError);

    const series = await provider.getOHLCV('TCS', { barsCount: 30 });
    expect(series.status).toBe('SIMULATED');
    expect(series.bars).toHaveLength(30);
    expect(series.warnings.some((w) => /PROTOTYPE FALLBACK/i.test(w))).toBe(true);

    const quote = await provider.getQuote('TCS');
    expect(quote.status).toBe('SIMULATED');
    expect(quote.symbol).toBe('TCS');
  });
});
