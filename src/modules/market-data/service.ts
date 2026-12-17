import 'server-only';
import type { AppDatabase } from '@/db/client';
import { marketInstruments } from '@/db/schema';
import { getServerConfig } from '@/lib/env';
import { MockMarketDataProvider } from './mock-provider';
import { MarketDataError, type MarketDataProvider } from './provider';
import { YahooDelayedMarketDataProvider } from './yahoo-provider';

let cachedYahooPrototypeProvider: YahooDelayedMarketDataProvider | null = null;

/**
 * Selects the configured MarketDataProvider.
 * Commercial LIVE feeds remain gated behind LIVE_MARKET_DATA_ENABLED=false until written
 * multi-user redistribution rights (e.g., TrueData commercial contract) are verified.
 * When MARKET_DATA_PROTOTYPE_FEED="yahoo-delayed" is opted in for prototype testing,
 * serves ~15m delayed NSE/BSE quotes with automatic fallback to MockMarketDataProvider.
 */
export function getMarketDataProvider(): MarketDataProvider {
  const config = getServerConfig();
  if (config.flags.liveMarketDataEnabled) {
    throw new MarketDataError(
      'Live market data feeds are disabled until written multi-user commercial licensing is verified.',
      403,
    );
  }
  if (config.marketDataPrototypeFeed === 'yahoo-delayed') {
    cachedYahooPrototypeProvider ??= new YahooDelayedMarketDataProvider();
    return cachedYahooPrototypeProvider;
  }
  return new MockMarketDataProvider();
}

export async function ensureMarketInstrumentsSeeded(db: AppDatabase): Promise<void> {
  const provider = getMarketDataProvider();
  const list = await provider.listInstruments();
  for (const item of list) {
    await db
      .insert(marketInstruments)
      .values({
        id: item.instrumentId,
        symbol: item.symbol,
        name: item.name,
        exchange: item.exchange,
        sector: item.sector,
        currency: item.currency,
        isSynthetic: item.isSynthetic,
      })
      .onConflictDoNothing();
  }
}
