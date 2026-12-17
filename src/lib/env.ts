import 'server-only';
import { z } from 'zod';

const BooleanFlagSchema = z
  .enum(['true', 'false'])
  .optional()
  .default('false')
  .transform((val) => val === 'true');

const ServerEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1).default('pglite://.local-pgdata'),
  AUTH_SECRET: z.string().optional(),
  APP_BASE_URL: z.string().url().default('http://localhost:3000'),

  // Compliance-gated flags: default false, fail-closed for regulated capabilities
  PUBLIC_RECOMMENDATIONS_ENABLED: BooleanFlagSchema,
  PERSONALIZED_ADVICE_ENABLED: BooleanFlagSchema,
  RESEARCH_LAB_ENABLED: BooleanFlagSchema,
  LIVE_BROKER_ENABLED: BooleanFlagSchema,
  AUTO_TRADING_ENABLED: BooleanFlagSchema,
  LIVE_MARKET_DATA_ENABLED: BooleanFlagSchema,
  REAL_EPHEMERIS_ENABLED: BooleanFlagSchema,

  MARKET_DATA_PROTOTYPE_FEED: z.enum(['mock', 'yahoo-delayed']).optional().default('mock'),
  AI_PROVIDER: z.enum(['mock', 'openai', 'gemini']).default('mock'),
  AI_API_KEY: z.string().optional().default(''),
});

const DEV_FALLBACK_AUTH_SECRET =
  'astrotrade-local-dev-only-session-secret-change-in-production-32bytes';

let warnedDevAuthSecret = false;

export interface FeatureFlags {
  publicRecommendationsEnabled: false;
  personalizedAdviceEnabled: false;
  researchLabEnabled: boolean;
  liveBrokerEnabled: false;
  autoTradingEnabled: false;
  liveMarketDataEnabled: false;
  realEphemerisEnabled: false;
}

export interface ServerConfig {
  nodeEnv: 'development' | 'test' | 'production';
  databaseUrl: string;
  authSecret: string;
  appBaseUrl: string;
  marketDataPrototypeFeed: 'mock' | 'yahoo-delayed';
  aiProvider: 'mock' | 'openai' | 'gemini';
  hasAiApiKey: boolean;
  flags: FeatureFlags;
}

/**
 * Parses and validates server-only environment configuration.
 * Mandatory compliance gates (public recommendations, personalised advice,
 * live broker execution, auto-trading, live market data, and unlicensed ephemeris)
 * remain hard-locked to false in this phase regardless of environment overrides.
 */
export function getServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const parsed = ServerEnvSchema.parse(env);

  let authSecret = parsed.AUTH_SECRET?.trim() ?? '';
  if (parsed.NODE_ENV === 'production') {
    if (authSecret.length < 32) {
      throw new Error(
        'AUTH_SECRET must be set to at least 32 characters in production environments.',
      );
    }
  } else if (authSecret.length < 32) {
    authSecret = DEV_FALLBACK_AUTH_SECRET;
    if (!warnedDevAuthSecret && parsed.NODE_ENV !== 'test') {
      warnedDevAuthSecret = true;
      console.warn(
        '[astrotrade:env] AUTH_SECRET not configured; using local development fallback secret.',
      );
    }
  }

  return {
    nodeEnv: parsed.NODE_ENV,
    databaseUrl: parsed.DATABASE_URL,
    authSecret,
    appBaseUrl: parsed.APP_BASE_URL,
    marketDataPrototypeFeed: parsed.MARKET_DATA_PROTOTYPE_FEED,
    aiProvider: parsed.AI_PROVIDER,
    hasAiApiKey: Boolean(parsed.AI_API_KEY && parsed.AI_API_KEY.trim().length > 0),
    flags: {
      // Hard compliance locks until legal, vendor, licence, and broker sign-off
      publicRecommendationsEnabled: false,
      personalizedAdviceEnabled: false,
      researchLabEnabled: parsed.RESEARCH_LAB_ENABLED,
      liveBrokerEnabled: false,
      autoTradingEnabled: false,
      liveMarketDataEnabled: false,
      realEphemerisEnabled: false,
    },
  };
}
