import type { OHLCVBar, OHLCVSeries } from '@/modules/market-data/schemas';

export interface IndicatorParams {
  smaPeriod: number;
  emaPeriod: number;
  rsiPeriod: number;
  macdFast: number;
  macdSlow: number;
  macdSignal: number;
  bollingerPeriod: number;
  bollingerStdDev: number;
  atrPeriod: number;
}

export const DEFAULT_INDICATOR_PARAMS: IndicatorParams = {
  smaPeriod: 20,
  emaPeriod: 20,
  rsiPeriod: 14,
  macdFast: 12,
  macdSlow: 26,
  macdSignal: 9,
  bollingerPeriod: 20,
  bollingerStdDev: 2,
  atrPeriod: 14,
};

function round4(n: number): number {
  return Number(n.toFixed(4));
}

export function computeSMA(closes: number[], period: number): Array<number | null> {
  if (period < 1 || !Number.isInteger(period)) {
    throw new Error(`SMA period must be a positive integer; received ${period}.`);
  }
  const result: Array<number | null> = [];
  let rollingSum = 0;
  for (let i = 0; i < closes.length; i++) {
    rollingSum += closes[i] ?? 0;
    if (i >= period) {
      rollingSum -= closes[i - period] ?? 0;
    }
    result.push(i >= period - 1 ? round4(rollingSum / period) : null);
  }
  return result;
}

export function computeEMA(closes: number[], period: number): Array<number | null> {
  if (period < 1 || !Number.isInteger(period)) {
    throw new Error(`EMA period must be a positive integer; received ${period}.`);
  }
  const result: Array<number | null> = new Array(closes.length).fill(null);
  if (closes.length < period) {
    return result;
  }

  let initialSum = 0;
  for (let i = 0; i < period; i++) {
    initialSum += closes[i] ?? 0;
  }
  let ema = initialSum / period;
  result[period - 1] = round4(ema);

  const multiplier = 2 / (period + 1);
  for (let i = period; i < closes.length; i++) {
    ema = ((closes[i] ?? 0) - ema) * multiplier + ema;
    result[i] = round4(ema);
  }
  return result;
}

export function computeRSI(closes: number[], period = 14): Array<number | null> {
  if (period < 1 || !Number.isInteger(period)) {
    throw new Error(`RSI period must be a positive integer; received ${period}.`);
  }
  const result: Array<number | null> = new Array(closes.length).fill(null);
  if (closes.length <= period) {
    return result;
  }

  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = (closes[i] ?? 0) - (closes[i - 1] ?? 0);
    if (diff >= 0) {
      gainSum += diff;
    } else {
      lossSum += -diff;
    }
  }

  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;
  result[period] = avgLoss === 0 ? 100 : round4(100 - 100 / (1 + avgGain / avgLoss));

  for (let i = period + 1; i < closes.length; i++) {
    const diff = (closes[i] ?? 0) - (closes[i - 1] ?? 0);
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    result[i] = avgLoss === 0 ? 100 : round4(100 - 100 / (1 + avgGain / avgLoss));
  }

  return result;
}

export interface MACDPoint {
  macd: number | null;
  signal: number | null;
  histogram: number | null;
}

export function computeMACD(
  closes: number[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9,
): MACDPoint[] {
  if (fastPeriod >= slowPeriod || fastPeriod < 1 || signalPeriod < 1) {
    throw new Error('MACD requires 1 <= fastPeriod < slowPeriod and signalPeriod >= 1.');
  }

  const fastEma = computeEMA(closes, fastPeriod);
  const slowEma = computeEMA(closes, slowPeriod);

  const macdLine: Array<number | null> = closes.map((_, i) => {
    const f = fastEma[i];
    const s = slowEma[i];
    return f !== null && f !== undefined && s !== null && s !== undefined ? round4(f - s) : null;
  });

  const validMacdValues: number[] = [];
  const validIndices: number[] = [];
  macdLine.forEach((val, idx) => {
    if (val !== null) {
      validMacdValues.push(val);
      validIndices.push(idx);
    }
  });

  const signalOnValid = computeEMA(validMacdValues, signalPeriod);
  const signalLine: Array<number | null> = new Array(closes.length).fill(null);
  validIndices.forEach((origIdx, vIdx) => {
    signalLine[origIdx] = signalOnValid[vIdx] ?? null;
  });

  return closes.map((_, i) => {
    const m = macdLine[i] ?? null;
    const s = signalLine[i] ?? null;
    return {
      macd: m,
      signal: s,
      histogram: m !== null && s !== null ? round4(m - s) : null,
    };
  });
}

export interface BollingerPoint {
  upper: number | null;
  middle: number | null;
  lower: number | null;
}

export function computeBollingerBands(
  closes: number[],
  period = 20,
  stdDevMultiplier = 2,
): BollingerPoint[] {
  if (period < 2 || stdDevMultiplier <= 0) {
    throw new Error('Bollinger Bands require period >= 2 and stdDevMultiplier > 0.');
  }
  const middleSma = computeSMA(closes, period);

  return closes.map((_, idx) => {
    const mid = middleSma[idx];
    if (mid === null || mid === undefined || idx < period - 1) {
      return { upper: null, middle: null, lower: null };
    }
    let sumSq = 0;
    for (let j = idx - period + 1; j <= idx; j++) {
      const diff = (closes[j] ?? 0) - mid;
      sumSq += diff * diff;
    }
    const stdDev = Math.sqrt(sumSq / period);
    return {
      upper: round4(mid + stdDevMultiplier * stdDev),
      middle: mid,
      lower: round4(mid - stdDevMultiplier * stdDev),
    };
  });
}

export function computeATR(bars: OHLCVBar[], period = 14): Array<number | null> {
  if (period < 1 || !Number.isInteger(period)) {
    throw new Error(`ATR period must be a positive integer; received ${period}.`);
  }
  const result: Array<number | null> = new Array(bars.length).fill(null);
  if (bars.length <= period) {
    return result;
  }

  const trueRanges: number[] = bars.map((bar, i) => {
    if (i === 0) {
      return bar.high - bar.low;
    }
    const prevClose = bars[i - 1]?.close ?? bar.close;
    return Math.max(
      bar.high - bar.low,
      Math.abs(bar.high - prevClose),
      Math.abs(bar.low - prevClose),
    );
  });

  let atrSum = 0;
  for (let i = 1; i <= period; i++) {
    atrSum += trueRanges[i] ?? 0;
  }
  let atr = atrSum / period;
  result[period] = round4(atr);

  for (let i = period + 1; i < bars.length; i++) {
    atr = (atr * (period - 1) + (trueRanges[i] ?? 0)) / period;
    result[i] = round4(atr);
  }
  return result;
}

export interface IndicatorBundleResult {
  instrumentId: string;
  symbol: string;
  provider: string;
  dataStatus: 'SIMULATED' | 'DELAYED' | 'LIVE';
  dataTimestamp: string;
  computedAt: string;
  isStale: boolean;
  warnings: string[];
  parameters: IndicatorParams;
  latest: {
    close: number | null;
    sma: number | null;
    ema: number | null;
    rsi: number | null;
    macd: MACDPoint | null;
    bollinger: BollingerPoint | null;
    atr: number | null;
  };
  series: {
    times: string[];
    sma: Array<number | null>;
    ema: Array<number | null>;
    rsi: Array<number | null>;
    macd: MACDPoint[];
    bollinger: BollingerPoint[];
    atr: Array<number | null>;
  };
  educationalNotes: string[];
}

export function computeIndicatorBundle(
  series: OHLCVSeries,
  partialParams: Partial<IndicatorParams> = {},
): IndicatorBundleResult {
  const params: IndicatorParams = { ...DEFAULT_INDICATOR_PARAMS, ...partialParams };
  const closes = series.bars.map((b) => b.close);
  const times = series.bars.map((b) => b.time);

  const sma = computeSMA(closes, params.smaPeriod);
  const ema = computeEMA(closes, params.emaPeriod);
  const rsi = computeRSI(closes, params.rsiPeriod);
  const macd = computeMACD(closes, params.macdFast, params.macdSlow, params.macdSignal);
  const bollinger = computeBollingerBands(closes, params.bollingerPeriod, params.bollingerStdDev);
  const atr = computeATR(series.bars, params.atrPeriod);

  const lastIdx = series.bars.length - 1;
  const warnings = [...series.warnings];
  if (series.bars.length < params.macdSlow + params.macdSignal) {
    warnings.push(
      `Insufficient bar count (${series.bars.length}) for full MACD convergence (${params.macdSlow + params.macdSignal} bars recommended).`,
    );
  }

  return {
    instrumentId: series.instrumentId,
    symbol: series.symbol,
    provider: series.provider,
    dataStatus: series.status,
    dataTimestamp: series.eventTimestamp,
    computedAt: new Date().toISOString(),
    isStale: series.isStale,
    warnings,
    parameters: params,
    latest: {
      close: lastIdx >= 0 ? (closes[lastIdx] ?? null) : null,
      sma: lastIdx >= 0 ? (sma[lastIdx] ?? null) : null,
      ema: lastIdx >= 0 ? (ema[lastIdx] ?? null) : null,
      rsi: lastIdx >= 0 ? (rsi[lastIdx] ?? null) : null,
      macd: lastIdx >= 0 ? (macd[lastIdx] ?? null) : null,
      bollinger: lastIdx >= 0 ? (bollinger[lastIdx] ?? null) : null,
      atr: lastIdx >= 0 ? (atr[lastIdx] ?? null) : null,
    },
    series: {
      times,
      sma,
      ema,
      rsi,
      macd,
      bollinger,
      atr,
    },
    educationalNotes: [
      `SMA(${params.smaPeriod}) and EMA(${params.emaPeriod}) summarize historical closing averages; lagging metrics do not predict future prices.`,
      `RSI(${params.rsiPeriod}) measures recent gain/loss momentum on a 0–100 scale using Wilder smoothing.`,
      `MACD(${params.macdFast},${params.macdSlow},${params.macdSignal}) tracks the difference between two exponential moving averages.`,
      `Bollinger Bands(${params.bollingerPeriod}, ${params.bollingerStdDev}σ) show price dispersion around SMA(${params.bollingerPeriod}).`,
      `ATR(${params.atrPeriod}) measures historical daily price range volatility in INR.`,
    ],
  };
}
