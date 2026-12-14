import type { MarketInstrument, MarketQuote, OHLCVSeries } from './schemas';

export class MarketDataError extends Error {
  constructor(
    message: string,
    public readonly statusCode: 400 | 403 | 404 = 400,
  ) {
    super(message);
    this.name = 'MarketDataError';
  }
}

export interface MarketDataQueryOptions {
  barsCount?: number;
  maxStalenessMinutes?: number;
  simulateStale?: boolean;
  simulateMissingGap?: boolean;
  referenceTimeIso?: string;
}

export interface MarketDataProvider {
  readonly providerName: string;
  readonly isSimulated: boolean;
  listInstruments(): Promise<MarketInstrument[]>;
  resolveInstrument(symbolOrId: string): Promise<MarketInstrument>;
  getQuote(symbolOrId: string, options?: MarketDataQueryOptions): Promise<MarketQuote>;
  getOHLCV(symbolOrId: string, options?: MarketDataQueryOptions): Promise<OHLCVSeries>;
}
