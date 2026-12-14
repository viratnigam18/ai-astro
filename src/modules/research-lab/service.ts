import 'server-only';
import { desc, eq } from 'drizzle-orm';
import type { AppDatabase } from '@/db/client';
import { experimentRuns, researchExperiments } from '@/db/schema';
import { getServerConfig } from '@/lib/env';
import { recordAuditEvent } from '@/modules/audit/service';
import type { SessionUser } from '@/modules/auth/session';
import { getMarketDataProvider } from '@/modules/market-data/service';
import {
  ExperimentRequestSchema,
  runWalkForwardExperiment,
  type ExperimentEvaluationMetrics,
  type ExperimentRequest,
} from './engine';

export class ResearchLabError extends Error {
  constructor(
    message: string,
    public readonly statusCode: 400 | 403 = 403,
  ) {
    super(message);
    this.name = 'ResearchLabError';
  }
}

export function assertResearchLabAccess(user: SessionUser | null): SessionUser {
  const config = getServerConfig();
  if (!config.flags.researchLabEnabled) {
    throw new ResearchLabError(
      'Research Lab is disabled by server configuration (RESEARCH_LAB_ENABLED=false).',
      403,
    );
  }
  if (!user || (user.role !== 'admin' && user.role !== 'researcher')) {
    throw new ResearchLabError(
      'Research Lab access is restricted to internal researcher/admin accounts.',
      403,
    );
  }
  return user;
}

export async function createAndRunResearchExperiment(
  db: AppDatabase,
  user: SessionUser | null,
  rawInput: ExperimentRequest,
) {
  const authorized = assertResearchLabAccess(user);
  const input = ExperimentRequestSchema.parse(rawInput);

  const marketProvider = getMarketDataProvider();
  const series = await marketProvider.getOHLCV(input.symbol, { barsCount: 180 });
  const metrics = runWalkForwardExperiment({
    bars: series.bars,
    featureGroup: input.featureGroup,
    costModel: input.costModel,
    splitConfig: input.splitConfig,
    datasetVersion: `${series.provider}:${series.instrumentId}`,
  });

  const saved = await db.transaction(async (tx) => {
    const [exp] = await tx
      .insert(researchExperiments)
      .values({
        title: input.title,
        hypothesis: input.hypothesis,
        datasetId: series.instrumentId,
        datasetVersion: metrics.datasetVersion,
        ruleVersion: metrics.ruleVersion,
        codeVersion: metrics.codeVersion,
        featureGroup: input.featureGroup,
        createdByUserId: authorized.id,
      })
      .returning();

    if (!exp) {
      throw new Error('Failed to persist research experiment.');
    }

    const [run] = await tx
      .insert(experimentRuns)
      .values({
        experimentId: exp.id,
        instrumentId: series.instrumentId,
        splitConfigJson: input.splitConfig as unknown as Record<string, unknown>,
        costModelJson: input.costModel as unknown as Record<string, unknown>,
        metricsJson: metrics as unknown as Record<string, unknown>,
        label: 'EXPERIMENTAL AND NOT VALIDATED',
        warningsJson: [...series.warnings, ...metrics.warnings],
      })
      .returning();

    return { experiment: exp, run, metrics };
  });

  await recordAuditEvent(db, {
    actorUserId: authorized.id,
    action: 'research.experiment_executed',
    resourceType: 'research_experiment',
    resourceId: saved.experiment.id,
    outcome: 'success',
    metadata: {
      featureGroup: input.featureGroup,
      instrumentId: series.instrumentId,
      label: 'EXPERIMENTAL AND NOT VALIDATED',
    },
  });

  return saved;
}

export async function listResearchExperiments(db: AppDatabase, user: SessionUser | null) {
  assertResearchLabAccess(user);
  const experiments = await db
    .select()
    .from(researchExperiments)
    .orderBy(desc(researchExperiments.createdAt))
    .limit(20);

  const results = [];
  for (const exp of experiments) {
    const [latestRun] = await db
      .select()
      .from(experimentRuns)
      .where(eq(experimentRuns.experimentId, exp.id))
      .orderBy(desc(experimentRuns.executedAt))
      .limit(1);

    results.push({
      experiment: exp,
      run: latestRun ?? null,
      metrics: (latestRun?.metricsJson ?? null) as ExperimentEvaluationMetrics | null,
    });
  }
  return results;
}
