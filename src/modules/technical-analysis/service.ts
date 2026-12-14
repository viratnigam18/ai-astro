import 'server-only';
import type { AppDatabase } from '@/db/client';
import { indicatorSnapshots } from '@/db/schema';
import {
  ensureMarketInstrumentsSeeded,
  getMarketDataProvider,
} from '@/modules/market-data/service';
import type { MarketDataQueryOptions } from '@/modules/market-data/provider';
import {
  computeIndicatorBundle,
  type IndicatorBundleResult,
  type IndicatorParams,
} from './indicators';

export async function analyzeInstrumentAndPersistSnapshot(
  db: AppDatabase,
  symbolOrId: string,
  options: MarketDataQueryOptions = {},
  indicatorParams: Partial<IndicatorParams> = {},
): Promise<{
  series: Awaited<ReturnType<ReturnType<typeof getMarketDataProvider>['getOHLCV']>>;
  indicators: IndicatorBundleResult;
}> {
  await ensureMarketInstrumentsSeeded(db);
  const provider = getMarketDataProvider();
  const series = await provider.getOHLCV(symbolOrId, options);
  const indicators = computeIndicatorBundle(series, indicatorParams);

  await db.insert(indicatorSnapshots).values({
    instrumentId: series.instrumentId,
    provider: series.provider,
    dataStatus: series.status,
    parametersJson: indicators.parameters as unknown as Record<string, unknown>,
    valuesJson: indicators.latest as unknown as Record<string, unknown>,
    dataTimestamp: new Date(series.eventTimestamp),
  });

  return { series, indicators };
}
