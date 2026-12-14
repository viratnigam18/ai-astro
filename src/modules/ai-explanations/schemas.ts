import { z } from 'zod';

export const PROMPT_VERSION_V1 = 'ai-explain-v1.0.0';

export const GroundedMarketContextSchema = z.object({
  instrumentId: z.string(),
  symbol: z.string(),
  exchange: z.enum(['NSE', 'BSE']),
  currency: z.literal('INR'),
  status: z.enum(['SIMULATED', 'DELAYED', 'LIVE']),
  provider: z.string(),
  eventTimestamp: z.string(),
  isStale: z.boolean(),
  missingCandleCount: z.number().int().nonnegative(),
  latestClose: z.number().nullable(),
  sma: z.number().nullable(),
  ema: z.number().nullable(),
  rsi: z.number().nullable(),
  atr: z.number().nullable(),
  smaPeriod: z.number().int().positive(),
  emaPeriod: z.number().int().positive(),
  rsiPeriod: z.number().int().positive(),
  atrPeriod: z.number().int().positive(),
});

/**
 * Strictly sanitized astrology summary: intentionally excludes birthDate, birthTime,
 * birthPlace, latitude, longitude, and user PII so personal birth details never leak to LLMs.
 */
export const SanitizedAstrologySummarySchema = z.object({
  calculationId: z.string(),
  engineName: z.string(),
  engineVersion: z.string(),
  isMock: z.boolean(),
  ayanamsa: z.string(),
  houseSystem: z.string(),
  ascendantSign: z.string().nullable(),
  sunSign: z.string(),
  moonSign: z.string(),
  calculatedAt: z.string(),
});

export const GroundedAIContextSchema = z.object({
  promptVersion: z.string().default(PROMPT_VERSION_V1),
  market: GroundedMarketContextSchema,
  astrology: SanitizedAstrologySummarySchema.nullable().default(null),
});

export const ObservedFactSchema = z.object({
  label: z.string().min(2).max(80),
  value: z.string().min(1).max(160),
  sourceTimestamp: z.string().min(4),
});

export const ValidatedAIExplanationSchema = z.object({
  promptVersion: z.string(),
  modelId: z.string(),
  summary: z.string().min(20).max(1500),
  observedFacts: z.array(ObservedFactSchema).min(2).max(12),
  limitationsAndCaveats: z.array(z.string().min(10)).min(1).max(10),
  dataQualityFlags: z.object({
    isSimulatedMarket: z.boolean(),
    isStaleMarket: z.boolean(),
    isMockAstrology: z.boolean(),
    hasMissingCandles: z.boolean(),
  }),
  complianceNotice: z.literal(
    'Educational explanation of supplied structured outputs only; not investment advice, price prediction, or an executable trade instruction.',
  ),
});

export type GroundedMarketContext = z.infer<typeof GroundedMarketContextSchema>;
export type SanitizedAstrologySummary = z.infer<typeof SanitizedAstrologySummarySchema>;
export type GroundedAIContext = z.infer<typeof GroundedAIContextSchema>;
export type ValidatedAIExplanation = z.infer<typeof ValidatedAIExplanationSchema>;
