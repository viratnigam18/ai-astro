import 'server-only';
import { z } from 'zod';
import type { AppDatabase } from '@/db/client';
import { aiExplanations } from '@/db/schema';
import { getServerConfig } from '@/lib/env';
import type { AstrologyCalculationResult } from '@/modules/astrology/schemas';
import { listUserCalculations } from '@/modules/astrology/service';
import { recordAuditEvent } from '@/modules/audit/service';
import { analyzeInstrumentAndPersistSnapshot } from '@/modules/technical-analysis/service';
import { MockAIExplanationProvider } from './mock-provider';
import { AIExplanationError, type AIExplanationProvider } from './provider';
import {
  GroundedAIContextSchema,
  PROMPT_VERSION_V1,
  type GroundedAIContext,
  type SanitizedAstrologySummary,
  type ValidatedAIExplanation,
} from './schemas';
import { validateGroundedExplanation } from './validator';

export const ExplainRequestSchema = z.object({
  symbol: z.string().trim().min(1).max(30).default('NIFTY50'),
  includeAstrologySummary: z.boolean().default(false),
  simulateStale: z.boolean().default(false),
});

export type ExplainRequest = z.input<typeof ExplainRequestSchema>;

export function getAIExplanationProvider(): AIExplanationProvider {
  const config = getServerConfig();
  if (config.aiProvider === 'mock') {
    return new MockAIExplanationProvider();
  }
  if (!config.hasAiApiKey) {
    throw new AIExplanationError(
      'External AI provider credentials are not configured; switch AI_PROVIDER=mock or configure server-side credentials.',
      503,
    );
  }
  // External LLM HTTP providers remain intentionally unactivated unless key & vendor contract are verified
  throw new AIExplanationError(
    `AI provider "${config.aiProvider}" requires vendor data-retention approval before live external calls.`,
    503,
  );
}

export async function generateAndPersistExplanation(
  db: AppDatabase,
  userId: string,
  rawRequest: ExplainRequest,
  providerOverride?: AIExplanationProvider,
): Promise<{
  id: string;
  explanation: ValidatedAIExplanation;
  context: GroundedAIContext;
}> {
  const req = ExplainRequestSchema.parse(rawRequest);
  const { series, indicators } = await analyzeInstrumentAndPersistSnapshot(db, req.symbol, {
    barsCount: 90,
    simulateStale: req.simulateStale,
  });

  let astrologySummary: SanitizedAstrologySummary | null = null;
  if (req.includeAstrologySummary) {
    const calcs = await listUserCalculations(db, userId, 1);
    const latest = calcs[0];
    if (latest) {
      const output = latest.outputJson as unknown as AstrologyCalculationResult;
      const sun = output.planets.find((p) => p.body === 'Sun')?.signName ?? 'Unknown';
      const moon = output.planets.find((p) => p.body === 'Moon')?.signName ?? 'Unknown';
      astrologySummary = {
        calculationId: latest.id,
        engineName: output.engineName,
        engineVersion: output.engineVersion,
        isMock: output.isMock,
        ayanamsa: output.settings.ayanamsa,
        houseSystem: output.settings.houseSystem,
        ascendantSign: output.ascendant?.signName ?? null,
        sunSign: sun,
        moonSign: moon,
        calculatedAt: output.calculatedAt,
      };
    }
  }

  const context = GroundedAIContextSchema.parse({
    promptVersion: PROMPT_VERSION_V1,
    market: {
      instrumentId: series.instrumentId,
      symbol: series.symbol,
      exchange: series.exchange,
      currency: series.currency,
      status: series.status,
      provider: series.provider,
      eventTimestamp: series.eventTimestamp,
      isStale: series.isStale,
      missingCandleCount: series.missingCandleDates.length,
      latestClose: indicators.latest.close,
      sma: indicators.latest.sma,
      ema: indicators.latest.ema,
      rsi: indicators.latest.rsi,
      atr: indicators.latest.atr,
      smaPeriod: indicators.parameters.smaPeriod,
      emaPeriod: indicators.parameters.emaPeriod,
      rsiPeriod: indicators.parameters.rsiPeriod,
      atrPeriod: indicators.parameters.atrPeriod,
    },
    astrology: astrologySummary,
  });

  const provider = providerOverride ?? getAIExplanationProvider();
  const inputType = astrologySummary ? 'combined_educational' : 'market_indicators';
  const inputRefIds = {
    instrumentId: series.instrumentId,
    eventTimestamp: series.eventTimestamp,
    ...(astrologySummary ? { calculationId: astrologySummary.calculationId } : {}),
  };

  try {
    const rawResponse = await provider.explain(context);
    const validated = validateGroundedExplanation(context, rawResponse);

    const [saved] = await db
      .insert(aiExplanations)
      .values({
        userId,
        promptVersion: validated.promptVersion,
        modelId: validated.modelId,
        providerName: provider.providerName,
        inputType,
        inputRefIdsJson: inputRefIds,
        structuredOutputJson: validated as unknown as Record<string, unknown>,
        validationPassed: true,
        rejectionReason: null,
      })
      .returning();

    if (!saved) {
      throw new Error('Failed to persist AI explanation.');
    }

    await recordAuditEvent(db, {
      actorUserId: userId,
      action: 'ai.explanation_generated',
      resourceType: 'ai_explanation',
      resourceId: saved.id,
      outcome: 'success',
      metadata: {
        promptVersion: validated.promptVersion,
        modelId: validated.modelId,
        providerName: provider.providerName,
        inputType,
      },
    });

    return { id: saved.id, explanation: validated, context };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    await db.insert(aiExplanations).values({
      userId,
      promptVersion: context.promptVersion,
      modelId: provider.modelId,
      providerName: provider.providerName,
      inputType,
      inputRefIdsJson: inputRefIds,
      structuredOutputJson: null,
      validationPassed: false,
      rejectionReason: reason,
    });
    await recordAuditEvent(db, {
      actorUserId: userId,
      action: 'ai.explanation_rejected',
      resourceType: 'ai_explanation',
      outcome: 'denied',
      metadata: { reason, providerName: provider.providerName },
    });
    throw err;
  }
}
