import { MarketDataError } from './provider';
import type { CorporateAction, MarketInstrument } from './schemas';

export interface IndiaInstrumentFixture {
  instrument: MarketInstrument;
  officialName: string;
  yahooSymbol: string;
  yahooFallbackSymbol?: string;
  seed: number;
  basePrice: number;
  dailyVolatility: number;
  baseVolume: number;
  corporateActions: CorporateAction[];
}

export const INDIA_INSTRUMENT_FIXTURES: IndiaInstrumentFixture[] = [
  {
    instrument: {
      instrumentId: 'SIM-NSE-NIFTY50',
      symbol: 'NIFTY50',
      aliases: ['NIFTY 50', 'NSE:NIFTY50', '^NSEI'],
      exchange: 'NSE',
      name: 'Synthetic Index Benchmark (Demo)',
      sector: 'Broad Index',
      currency: 'INR',
      isSynthetic: true,
    },
    officialName: 'NIFTY 50 Index',
    yahooSymbol: '^NSEI',
    seed: 10101,
    basePrice: 23650,
    dailyVolatility: 0.0085,
    baseVolume: 285000000,
    corporateActions: [],
  },
  {
    instrument: {
      instrumentId: 'SIM-NSE-RELIANCE',
      symbol: 'RELIANCE',
      aliases: ['NSE:RELIANCE', 'RELIANCE.NS'],
      exchange: 'NSE',
      name: 'Synthetic Energy & Digital Conglomerate (Demo)',
      sector: 'Energy & Telecom',
      currency: 'INR',
      isSynthetic: true,
    },
    officialName: 'Reliance Industries Limited',
    yahooSymbol: 'RELIANCE.NS',
    seed: 20202,
    basePrice: 1275,
    dailyVolatility: 0.014,
    baseVolume: 7400000,
    corporateActions: [
      {
        date: '2026-10-15',
        type: 'SPLIT',
        factorOrAmount: 2,
        description: 'Simulated 2:1 stock split adjustment applied cleanly to synthetic history.',
      },
    ],
  },
  {
    instrument: {
      instrumentId: 'SIM-NSE-TCS',
      symbol: 'TCS',
      aliases: ['NSE:TCS', 'TCS.NS'],
      exchange: 'NSE',
      name: 'Synthetic IT Consulting Services (Demo)',
      sector: 'Information Technology',
      currency: 'INR',
      isSynthetic: true,
    },
    officialName: 'Tata Consultancy Services Limited',
    yahooSymbol: 'TCS.NS',
    seed: 30303,
    basePrice: 4040,
    dailyVolatility: 0.012,
    baseVolume: 2450000,
    corporateActions: [
      {
        date: '2026-11-04',
        type: 'DIVIDEND',
        factorOrAmount: 28,
        description:
          'Simulated interim dividend INR 28/share recorded in corporate action metadata.',
      },
    ],
  },
  {
    instrument: {
      instrumentId: 'SIM-NSE-HDFCBANK',
      symbol: 'HDFCBANK',
      aliases: ['NSE:HDFCBANK', 'HDFCBANK.NS'],
      exchange: 'NSE',
      name: 'Synthetic Private Banking Equity (Demo)',
      sector: 'Banking & Finance',
      currency: 'INR',
      isSynthetic: true,
    },
    officialName: 'HDFC Bank Limited',
    yahooSymbol: 'HDFCBANK.NS',
    seed: 40404,
    basePrice: 1690,
    dailyVolatility: 0.011,
    baseVolume: 14800000,
    corporateActions: [],
  },
  {
    instrument: {
      instrumentId: 'SIM-BSE-INFY',
      symbol: 'INFY',
      aliases: ['BSE:INFY', 'INFY.BO', 'INFY.NS', 'NSE:INFY'],
      exchange: 'BSE',
      name: 'Synthetic Software Enterprise Equity (Demo)',
      sector: 'Information Technology',
      currency: 'INR',
      isSynthetic: true,
    },
    officialName: 'Infosys Limited',
    yahooSymbol: 'INFY.BO',
    yahooFallbackSymbol: 'INFY.NS',
    seed: 50505,
    basePrice: 1875,
    dailyVolatility: 0.013,
    baseVolume: 5100000,
    corporateActions: [],
  },
  {
    instrument: {
      instrumentId: 'SIM-NSE-SBIN',
      symbol: 'SBIN',
      aliases: ['NSE:SBIN', 'SBIN.NS'],
      exchange: 'NSE',
      name: 'Synthetic Public Sector Bank Equity (Demo)',
      sector: 'Banking & Finance',
      currency: 'INR',
      isSynthetic: true,
    },
    officialName: 'State Bank of India',
    yahooSymbol: 'SBIN.NS',
    seed: 60606,
    basePrice: 825,
    dailyVolatility: 0.015,
    baseVolume: 16200000,
    corporateActions: [],
  },
];

// Deterministic NSE/BSE holiday calendar for 2026
export const INDIAN_MARKET_HOLIDAYS = new Set<string>([
  '2026-01-26', // Republic Day
  '2026-03-04', // Holi
  '2026-03-27', // Good Friday / Holiday
  '2026-04-14', // Ambedkar Jayanti
  '2026-05-01', // Maharashtra Day
  '2026-08-15', // Independence Day
  '2026-10-02', // Gandhi Jayanti
  '2026-11-10', // Diwali / Balipratipada fixture
]);

export function round2(n: number): number {
  return Number(n.toFixed(2));
}

export function resolveFixtureEntry(
  symbolOrId: string,
  providerLabel: string,
): IndiaInstrumentFixture {
  const norm = symbolOrId.trim().toUpperCase();
  const found = INDIA_INSTRUMENT_FIXTURES.find(
    (f) =>
      f.instrument.instrumentId.toUpperCase() === norm ||
      f.instrument.symbol.toUpperCase() === norm ||
      f.instrument.aliases.some((alias) => alias.toUpperCase() === norm),
  );
  if (!found) {
    throw new MarketDataError(`Instrument "${symbolOrId}" is not mapped in ${providerLabel}.`, 404);
  }
  return found;
}
