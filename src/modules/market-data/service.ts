import 'server-only';
import type { AppDatabase } from '@/db/client';
import { marketInstruments } from '@/db/schema';
import { getServerConfig } from '@/lib/env';
import { MockMarketDataProvider } from './mock-provider';
import { MarketDataError, type MarketDataProvider } from './provider';

/**
 * Selects the configured MarketDataProvider.
 * Live feeds remain gated behind LIVE_MARKET_DATA_ENABLED=false until commercial multi-user redistribution rights are obtained.
 */
export function getMarketDataProvider(): MarketDataProvider {
  const config = getServerConfig();
  if (config.flags.liveMarketDataEnabled) {
    throw new MarketDataError(
      'Live market data feeds are disabled until written multi-user commercial licensing is verified.',
      403,
    );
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
