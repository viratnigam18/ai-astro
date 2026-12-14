import { z } from 'zod';

export const MarketStatusSchema = z.enum(['SIMULATED', 'DELAYED', 'LIVE']);

export const MarketInstrumentSchema = z.object({
  instrumentId: z.string(),
  symbol: z.string(),
  aliases: z.array(z.string()),
  exchange: z.enum(['NSE', 'BSE']),
  name: z.string(),
  sector: z.string(),
  currency: z.literal('INR'),
  isSynthetic: z.boolean(),
});

export const MarketQuoteSchema = z.object({
  provider: z.string(),
  exchange: z.enum(['NSE', 'BSE']),
  instrumentId: z.string(),
  symbol: z.string(),
  eventTimestamp: z.string(),
  fetchedTimestamp: z.string(),
  status: MarketStatusSchema,
  currency: z.literal('INR'),
  price: z.number(),
  open: z.number(),
  high: z.number(),
  low: z.number(),
  previousClose: z.number(),
  change: z.number(),
  changePct: z.number(),
  volume: z.number().int().nonnegative(),
  isStale: z.boolean(),
  stalenessReason: z.string().nullable(),
});

export const OHLCVBarSchema = z.object({
  time: z.string(),
  open: z.number(),
  high: z.number(),
  low: z.number(),
  close: z.number(),
  volume: z.number().int().nonnegative(),
});

export const CorporateActionSchema = z.object({
  date: z.string(),
  type: z.enum(['SPLIT', 'DIVIDEND']),
  factorOrAmount: z.number(),
  description: z.string(),
});

export const OHLCVSeriesSchema = z.object({
  provider: z.string(),
  exchange: z.enum(['NSE', 'BSE']),
  instrumentId: z.string(),
  symbol: z.string(),
  interval: z.literal('1D'),
  status: MarketStatusSchema,
  currency: z.literal('INR'),
  eventTimestamp: z.string(),
  fetchedTimestamp: z.string(),
  isStale: z.boolean(),
  stalenessReason: z.string().nullable(),
  adjustedForCorporateActions: z.boolean(),
  corporateActions: z.array(CorporateActionSchema),
  skippedHolidays: z.array(z.string()),
  missingCandleDates: z.array(z.string()),
  warnings: z.array(z.string()),
  bars: z.array(OHLCVBarSchema),
});

export type MarketInstrument = z.infer<typeof MarketInstrumentSchema>;
export type MarketQuote = z.infer<typeof MarketQuoteSchema>;
export type OHLCVBar = z.infer<typeof OHLCVBarSchema>;
export type CorporateAction = z.infer<typeof CorporateActionSchema>;
export type OHLCVSeries = z.infer<typeof OHLCVSeriesSchema>;
