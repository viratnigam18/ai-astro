import { AIExplanationError } from './provider';
import {
  ValidatedAIExplanationSchema,
  type GroundedAIContext,
  type ValidatedAIExplanation,
} from './schemas';

const FORBIDDEN_ADVICE_PATTERNS = [
  /\b(buy now|sell now|strong buy|strong sell|accumulate now|short now)\b/i,
  /\b(target price|price target|upside target|guaranteed return|sure[- ]?shot|risk[- ]?free)\b/i,
  /\b(100%\s*accurate|guaranteed profit|execute trade|place order)\b/i,
];

const PII_LEAK_PATTERNS = [
  /\b\d{4}-\d{2}-\d{2}\b/, // Birth date pattern should never appear in explanation text
  /\bbirth\s*time\b/i,
  /\blatitude\b/i,
  /\blongitude\b/i,
];

function buildAllowedNumberSet(context: GroundedAIContext): Set<string> {
  const allowed = new Set<string>();
  const addNum = (n: number | null | undefined) => {
    if (n === null || n === undefined || !Number.isFinite(n)) {
      return;
    }
    allowed.add(String(n));
    allowed.add(n.toFixed(2));
    allowed.add(n.toFixed(1));
    allowed.add(String(Math.round(n)));
  };

  addNum(context.market.latestClose);
  addNum(context.market.sma);
  addNum(context.market.ema);
  addNum(context.market.rsi);
  addNum(context.market.atr);
  addNum(context.market.smaPeriod);
  addNum(context.market.emaPeriod);
  addNum(context.market.rsiPeriod);
  addNum(context.market.atrPeriod);
  addNum(context.market.missingCandleCount);

  // Common safe technical definitions (e.g. RSI 0-100 scale, 30/70 reference thresholds)
  for (const safe of ['0', '30', '50', '70', '100', '1', '2', '50']) {
    allowed.add(safe);
  }
  return allowed;
}

/**
 * Validates that an AI explanation conforms to the typed JSON contract,
 * contains zero invented prices/degrees/returns/advice, surfaces missing/stale/simulated
 * status transparently, and leaks zero personal birth details.
 */
export function validateGroundedExplanation(
  context: GroundedAIContext,
  rawCandidate: unknown,
): ValidatedAIExplanation {
  const parsed = ValidatedAIExplanationSchema.safeParse(rawCandidate);
  if (!parsed.success) {
    throw new AIExplanationError(
      `AI explanation failed schema validation: ${parsed.error.issues[0]?.message ?? 'invalid contract'}`,
      422,
    );
  }

  const explanation = parsed.data;
  const fullText = [
    explanation.summary,
    ...explanation.observedFacts.map((f) => `${f.label}: ${f.value}`),
    ...explanation.limitationsAndCaveats,
  ].join('\n');

  for (const pattern of FORBIDDEN_ADVICE_PATTERNS) {
    if (pattern.test(fullText)) {
      throw new AIExplanationError(
        `AI output rejected: contains prohibited investment recommendation or return guarantee language (${pattern.source}).`,
        422,
      );
    }
  }

  for (const piiPattern of PII_LEAK_PATTERNS) {
    if (piiPattern.test(explanation.summary)) {
      throw new AIExplanationError(
        'AI output rejected: summary referenced prohibited birth PII/date/coordinate patterns.',
        422,
      );
    }
  }

  // Check currency/degree/price numeric grounding in summary + observedFacts
  const allowedNumbers = buildAllowedNumberSet(context);
  const priceMatches = [
    ...explanation.summary.matchAll(/(?:INR|₹|Rs\.?)\s*([0-9]+(?:\.[0-9]+)?)/gi),
    ...explanation.observedFacts.flatMap((f) => [
      ...f.value.matchAll(/(?:INR|₹|Rs\.?)\s*([0-9]+(?:\.[0-9]+)?)/gi),
    ]),
  ];
  for (const match of priceMatches) {
    const token = match[1];
    if (token && !allowedNumbers.has(token)) {
      throw new AIExplanationError(
        `AI output rejected: hallucinated currency amount "${match[0]}" not present in supplied structured inputs.`,
        422,
      );
    }
  }

  // Check invented planetary degrees (e.g. "142.5°" or "18 deg") when not supplied
  const degreeMatches = [...fullText.matchAll(/([0-9]+(?:\.[0-9]+)?)\s*(?:°|deg\b|degrees\b)/gi)];
  if (degreeMatches.length > 0) {
    throw new AIExplanationError(
      `AI output rejected: unsupported planetary degree claim "${degreeMatches[0]?.[0]}" not present in sanitized astrology summary.`,
      422,
    );
  }

  // Require transparent disclosure of simulated, stale, missing, or mock status
  const caveatsJoined = explanation.limitationsAndCaveats.join(' ').toLowerCase();
  if (
    context.market.status === 'SIMULATED' &&
    (!explanation.dataQualityFlags.isSimulatedMarket ||
      (!caveatsJoined.includes('simulated') && !caveatsJoined.includes('synthetic')))
  ) {
    throw new AIExplanationError(
      'AI output rejected: failed to disclose SIMULATED market data status.',
      422,
    );
  }
  if (context.market.status === 'DELAYED' && !caveatsJoined.includes('delayed')) {
    throw new AIExplanationError(
      'AI output rejected: failed to disclose DELAYED market data status.',
      422,
    );
  }
  if (
    context.market.isStale &&
    (!explanation.dataQualityFlags.isStaleMarket || !caveatsJoined.includes('stale'))
  ) {
    throw new AIExplanationError(
      'AI output rejected: failed to disclose STALE market data status.',
      422,
    );
  }
  if (
    context.astrology?.isMock &&
    (!explanation.dataQualityFlags.isMockAstrology || !caveatsJoined.includes('mock'))
  ) {
    throw new AIExplanationError(
      'AI output rejected: failed to disclose MOCK astrology engine status.',
      422,
    );
  }

  return explanation;
}
