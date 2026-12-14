import { z } from 'zod';
import type { OHLCVBar } from '@/modules/market-data/schemas';
import { computeSMA } from '@/modules/technical-analysis/indicators';

export const FeatureGroupSchema = z.enum(['astrology_only', 'market_only', 'combined']);

export const CostModelSchema = z.object({
  brokerageBps: z.number().min(0).max(200).default(5),
  sttAndTaxesBps: z.number().min(0).max(200).default(10),
  slippageAndSpreadBps: z.number().min(0).max(200).default(10),
});

export const SplitConfigSchema = z.object({
  folds: z.number().int().min(2).max(6).default(3),
  warmupBars: z.number().int().min(10).max(60).default(20),
});

export const ExperimentRequestSchema = z.object({
  title: z.string().trim().min(5).max(120),
  hypothesis: z.string().trim().min(10).max(500),
  symbol: z.string().trim().min(1).max(30).default('NIFTY50'),
  featureGroup: FeatureGroupSchema,
  costModel: CostModelSchema.default({
    brokerageBps: 5,
    sttAndTaxesBps: 10,
    slippageAndSpreadBps: 10,
  }),
  splitConfig: SplitConfigSchema.default({
    folds: 3,
    warmupBars: 20,
  }),
});

export type FeatureGroup = z.infer<typeof FeatureGroupSchema>;
export type CostModel = z.infer<typeof CostModelSchema>;
export type SplitConfig = z.infer<typeof SplitConfigSchema>;
export type ExperimentRequest = z.input<typeof ExperimentRequestSchema>;

export interface FoldMetrics {
  foldIndex: number;
  startDate: string;
  endDate: string;
  outOfSampleBars: number;
  netReturnPct: number;
  buyHoldReturnPct: number;
  tradeCount: number;
}

export interface ExperimentEvaluationMetrics {
  label: 'EXPERIMENTAL AND NOT VALIDATED';
  featureGroup: FeatureGroup;
  codeVersion: string;
  datasetVersion: string;
  ruleVersion: string;
  outOfSampleBars: number;
  tradeCount: number;
  grossReturnPct: number;
  netReturnPct: number;
  totalCostDragPct: number;
  annualizedVolPct: number;
  maxDrawdownPct: number;
  sharpeEstimate: number;
  meanDailyReturnBps: number;
  uncertainty95CiBps: number;
  baselineBuyHoldReturnPct: number;
  baselineFiftyPercentExposurePct: number;
  excessVsBuyHoldPct: number;
  folds: FoldMetrics[];
  warnings: string[];
}

function round4(n: number): number {
  return Number(n.toFixed(4));
}

/**
 * Deterministic point-in-time mock astrology signal based solely on date t (never future dates).
 * Computes approximate synodic lunar angle (0..360 deg) for date t strictly for hypothesis testing.
 */
export function computePointInTimeAstroFeature(dateIso: string): {
  lunarCycleDeg: number;
  waxingHalfFlag: 0 | 1;
} {
  const refMs = Date.UTC(2000, 0, 6, 18, 14, 0); // Reference new moon epoch
  const targetMs = Date.parse(`${dateIso}T10:00:00Z`);
  const synodicDays = 29.530588853;
  const elapsedDays = (targetMs - refMs) / 86400000;
  const cycleFrac = (((elapsedDays / synodicDays) % 1) + 1) % 1;
  const lunarCycleDeg = round4(cycleFrac * 360);
  // Strictly deterministic hypothesis test feature (not an advice rule)
  const waxingHalfFlag: 0 | 1 = lunarCycleDeg < 180 ? 1 : 0;
  return { lunarCycleDeg, waxingHalfFlag };
}

/**
 * Evaluates a point-in-time position signal (0 or 1 exposure) across strictly out-of-sample
 * walk-forward folds without look-ahead bias:
 * Signal computed from data <= t applies ONLY to return from bar t close to bar t+1 close.
 */
export function runWalkForwardExperiment(params: {
  bars: OHLCVBar[];
  featureGroup: FeatureGroup;
  costModel: CostModel;
  splitConfig: SplitConfig;
  datasetVersion?: string;
  ruleVersion?: string;
  codeVersion?: string;
}): ExperimentEvaluationMetrics {
  const { bars, featureGroup, costModel, splitConfig } = params;
  const minRequired = splitConfig.warmupBars + splitConfig.folds * 5;
  if (bars.length < minRequired) {
    throw new Error(
      `Insufficient historical bars (${bars.length}); need at least ${minRequired} for ${splitConfig.folds} walk-forward folds.`,
    );
  }

  // Compute point-in-time market indicator strictly using closes up to index t
  const closes = bars.map((b) => b.close);
  const smaShort = computeSMA(closes, 5);
  const smaLong = computeSMA(closes, Math.min(20, splitConfig.warmupBars));

  const signals: Array<0 | 1> = bars.map((bar, idx) => {
    if (idx < splitConfig.warmupBars) {
      return 0;
    }
    const sShort = smaShort[idx];
    const sLong = smaLong[idx];
    const marketBullish =
      sShort !== null &&
      sShort !== undefined &&
      sLong !== null &&
      sLong !== undefined &&
      sShort > sLong
        ? 1
        : 0;
    const astroFlag = computePointInTimeAstroFeature(bar.time).waxingHalfFlag;

    if (featureGroup === 'astrology_only') {
      return astroFlag;
    }
    if (featureGroup === 'market_only') {
      return marketBullish as 0 | 1;
    }
    return marketBullish === 1 && astroFlag === 1 ? 1 : 0;
  });

  const roundTripSideCostRate =
    (costModel.brokerageBps + costModel.sttAndTaxesBps + costModel.slippageAndSpreadBps) / 10000;

  const evalStart = splitConfig.warmupBars;
  const evalEnd = bars.length - 1; // last bar produces return into next bar
  const totalEvalSteps = evalEnd - evalStart;
  const foldSize = Math.floor(totalEvalSteps / splitConfig.folds);

  let equityNet = 1;
  let equityGross = 1;
  let equityBuyHold = 1;
  let equityFiftyPct = 1;
  let peakEquity = 1;
  let maxDrawdown = 0;
  let prevPosition: 0 | 1 = 0;
  let tradeCount = 0;

  const dailyNetReturns: number[] = [];
  const folds: FoldMetrics[] = [];

  for (let f = 0; f < splitConfig.folds; f++) {
    const fStart = evalStart + f * foldSize;
    const fEnd = f === splitConfig.folds - 1 ? evalEnd : evalStart + (f + 1) * foldSize;

    let foldNet = 1;
    let foldBh = 1;
    let foldTrades = 0;

    for (let t = fStart; t < fEnd; t++) {
      const barToday = bars[t];
      const barNext = bars[t + 1];
      if (!barToday || !barNext || barToday.close <= 0) {
        continue;
      }

      // Position decided strictly at t close, realized on t -> t+1
      const position = signals[t] ?? 0;
      const assetReturn = (barNext.close - barToday.close) / barToday.close;
      const turnover = Math.abs(position - prevPosition);
      if (turnover > 0) {
        tradeCount += 1;
        foldTrades += 1;
      }
      prevPosition = position;

      const grossDay = position * assetReturn;
      const costDay = turnover * roundTripSideCostRate;
      const netDay = grossDay - costDay;

      dailyNetReturns.push(netDay);
      equityGross *= 1 + grossDay;
      equityNet *= 1 + netDay;
      equityBuyHold *= 1 + assetReturn;
      equityFiftyPct *= 1 + 0.5 * assetReturn;

      foldNet *= 1 + netDay;
      foldBh *= 1 + assetReturn;

      if (equityNet > peakEquity) {
        peakEquity = equityNet;
      }
      const dd = (peakEquity - equityNet) / peakEquity;
      if (dd > maxDrawdown) {
        maxDrawdown = dd;
      }
    }

    folds.push({
      foldIndex: f + 1,
      startDate: bars[fStart]?.time ?? '',
      endDate: bars[fEnd]?.time ?? '',
      outOfSampleBars: Math.max(0, fEnd - fStart),
      netReturnPct: round4((foldNet - 1) * 100),
      buyHoldReturnPct: round4((foldBh - 1) * 100),
      tradeCount: foldTrades,
    });
  }

  const n = dailyNetReturns.length;
  const meanDaily = n > 0 ? dailyNetReturns.reduce((a, b) => a + b, 0) / n : 0;
  const varianceDaily =
    n > 1 ? dailyNetReturns.reduce((sum, r) => sum + (r - meanDaily) ** 2, 0) / (n - 1) : 0;
  const stdDaily = Math.sqrt(varianceDaily);
  const annualizedVolPct = round4(stdDaily * Math.sqrt(252) * 100);
  const sharpeEstimate = stdDaily > 0 ? round4((meanDaily / stdDaily) * Math.sqrt(252)) : 0;
  const stdError = n > 0 ? stdDaily / Math.sqrt(n) : 0;
  const uncertainty95CiBps = round4(1.96 * stdError * 10000);

  const grossReturnPct = round4((equityGross - 1) * 100);
  const netReturnPct = round4((equityNet - 1) * 100);
  const baselineBuyHoldReturnPct = round4((equityBuyHold - 1) * 100);

  const warnings: string[] = [
    'EXPERIMENTAL AND NOT VALIDATED: Research results on synthetic fixtures must never be treated as live trading signals.',
  ];
  if (tradeCount < 15) {
    warnings.push(
      `Low sample size warning: only ${tradeCount} turnover trades observed across ${n} out-of-sample bars; statistical uncertainty is high.`,
    );
  }
  if (netReturnPct <= baselineBuyHoldReturnPct) {
    warnings.push(
      'Net strategy return did not outperform the passive Buy & Hold baseline after transaction cost assumptions.',
    );
  }

  return {
    label: 'EXPERIMENTAL AND NOT VALIDATED',
    featureGroup,
    codeVersion: params.codeVersion ?? 'research-lab-v4.0.0',
    datasetVersion: params.datasetVersion ?? 'synthetic-mock-2026-12',
    ruleVersion: params.ruleVersion ?? 'pit-sma-lunar-v1',
    outOfSampleBars: n,
    tradeCount,
    grossReturnPct,
    netReturnPct,
    totalCostDragPct: round4(grossReturnPct - netReturnPct),
    annualizedVolPct,
    maxDrawdownPct: round4(maxDrawdown * 100),
    sharpeEstimate,
    meanDailyReturnBps: round4(meanDaily * 10000),
    uncertainty95CiBps,
    baselineBuyHoldReturnPct,
    baselineFiftyPercentExposurePct: round4((equityFiftyPct - 1) * 100),
    excessVsBuyHoldPct: round4(netReturnPct - baselineBuyHoldReturnPct),
    folds,
    warnings,
  };
}
