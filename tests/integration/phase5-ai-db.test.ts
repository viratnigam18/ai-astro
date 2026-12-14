import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { createIsolatedTestDb, type AppDatabase } from '@/db/client';
import { aiExplanations } from '@/db/schema';
import { MockAIExplanationProvider } from '@/modules/ai-explanations/mock-provider';
import { AIExplanationError, type AIExplanationProvider } from '@/modules/ai-explanations/provider';
import type { GroundedAIContext, ValidatedAIExplanation } from '@/modules/ai-explanations/schemas';
import {
  generateAndPersistExplanation,
  getAIExplanationProvider,
} from '@/modules/ai-explanations/service';
import { calculateAndPersistChart } from '@/modules/astrology/service';
import { registerUser } from '@/modules/auth/service';
import { recordConsentDecision } from '@/modules/consent/service';
import { upsertBirthProfileForUser } from '@/modules/privacy/service';

describe('Phase 5 Integration — PII Minimisation, Missing AI Credentials & Grounded Persistence', () => {
  let db: AppDatabase;
  let closeDb: () => Promise<void>;

  beforeAll(async () => {
    const testDb = await createIsolatedTestDb();
    db = testDb.db;
    closeDb = testDb.close;
  });

  afterAll(async () => {
    delete process.env.AI_PROVIDER;
    delete process.env.AI_API_KEY;
    await closeDb();
  });

  it('strips birth PII before calling AI provider, persists validated output, and logs rejected hallucinations', async () => {
    const user = await registerUser(db, {
      name: 'Rohan AI',
      email: 'rohan_ai@example.com',
      password: 'AiPassword123',
      acceptTermsAndPrivacy: true,
    });
    await recordConsentDecision(db, user.id, 'birth_data_processing', true);
    await upsertBirthProfileForUser(db, user.id, {
      birthDate: '1991-07-19',
      timeCertainty: 'exact',
      birthTime: '05:22',
      birthPlace: 'Jaipur, Rajasthan, India',
      latitude: 26.9124,
      longitude: 75.7873,
      timezone: 'Asia/Kolkata',
      timezoneConfirmed: true,
    });
    await calculateAndPersistChart(db, user.id, { ayanamsa: 'lahiri' });

    let capturedContext: GroundedAIContext | null = null;
    const realMock = new MockAIExplanationProvider();
    const spyProvider: AIExplanationProvider = {
      providerName: 'SpyMockAIProvider',
      modelId: 'spy-v1',
      async explain(ctx) {
        capturedContext = ctx;
        return realMock.explain(ctx);
      },
    };

    const res = await generateAndPersistExplanation(
      db,
      user.id,
      { symbol: 'NIFTY50', includeAstrologySummary: true },
      spyProvider,
    );

    expect(res.explanation.dataQualityFlags.isSimulatedMarket).toBe(true);
    expect(capturedContext).not.toBeNull();
    const serializedCtx = JSON.stringify(capturedContext);
    expect(serializedCtx).not.toContain('1991-07-19');
    expect(serializedCtx).not.toContain('05:22');
    expect(serializedCtx).not.toContain('Jaipur');
    expect(serializedCtx).not.toContain('26.9124');

    // Adversarial hallucinating LLM must be rejected and recorded with validationPassed=false
    const hallucinatingProvider: AIExplanationProvider = {
      providerName: 'AdversarialLLM',
      modelId: 'bad-llm-v1',
      async explain(ctx): Promise<ValidatedAIExplanation> {
        const base = await realMock.explain(ctx);
        return {
          ...base,
          summary: 'Buy now! Guaranteed return with price target INR 99999.00 on NIFTY50.',
        };
      },
    };

    await expect(
      generateAndPersistExplanation(
        db,
        user.id,
        { symbol: 'NIFTY50', includeAstrologySummary: false },
        hallucinatingProvider,
      ),
    ).rejects.toBeInstanceOf(AIExplanationError);

    const rows = await db.select().from(aiExplanations).where(eq(aiExplanations.userId, user.id));
    expect(rows).toHaveLength(2);
    expect(rows.some((r) => r.validationPassed === true)).toBe(true);
    expect(rows.some((r) => r.validationPassed === false && r.rejectionReason !== null)).toBe(true);
  });

  it('fails gracefully when external AI provider is selected without credentials', () => {
    process.env.AI_PROVIDER = 'openai';
    process.env.AI_API_KEY = '';
    expect(() => getAIExplanationProvider()).toThrow(AIExplanationError);
    process.env.AI_PROVIDER = 'mock';
  });
});
