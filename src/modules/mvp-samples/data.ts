export interface Phase1SampleInstrument {
  instrumentId: string;
  symbol: string;
  name: string;
  exchange: 'NSE' | 'BSE';
  currency: 'INR';
  lastPrice: number;
  changePct: number;
  provider: string;
  status: 'SIMULATED';
  eventTimestamp: string;
}

export interface Phase1SampleMuhuratSlot {
  id: string;
  label: string;
  windowIst: string;
  classification: 'Auspicious (Sample)' | 'Neutral (Sample)' | 'Caution (Sample)';
  ruleVersion: string;
  rationale: string;
}

export const PHASE1_SAMPLE_INSTRUMENTS: Phase1SampleInstrument[] = [
  {
    instrumentId: 'SIM-NSE-NIFTY50',
    symbol: 'NIFTY 50',
    name: 'Synthetic Index Benchmark (Demo)',
    exchange: 'NSE',
    currency: 'INR',
    lastPrice: 24385.5,
    changePct: 0.42,
    provider: 'MockSampleFixture (Phase 1)',
    status: 'SIMULATED',
    eventTimestamp: '2026-12-09T15:30:00+05:30',
  },
  {
    instrumentId: 'SIM-NSE-RELIANCE',
    symbol: 'RELIANCE',
    name: 'Synthetic Energy & Telecom Equity (Demo)',
    exchange: 'NSE',
    currency: 'INR',
    lastPrice: 1312.4,
    changePct: -0.35,
    provider: 'MockSampleFixture (Phase 1)',
    status: 'SIMULATED',
    eventTimestamp: '2026-12-09T15:30:00+05:30',
  },
  {
    instrumentId: 'SIM-NSE-TCS',
    symbol: 'TCS',
    name: 'Synthetic IT Services Equity (Demo)',
    exchange: 'NSE',
    currency: 'INR',
    lastPrice: 4186.75,
    changePct: 0.88,
    provider: 'MockSampleFixture (Phase 1)',
    status: 'SIMULATED',
    eventTimestamp: '2026-12-09T15:30:00+05:30',
  },
  {
    instrumentId: 'SIM-NSE-HDFCBANK',
    symbol: 'HDFCBANK',
    name: 'Synthetic Banking Equity (Demo)',
    exchange: 'NSE',
    currency: 'INR',
    lastPrice: 1744.2,
    changePct: 0.19,
    provider: 'MockSampleFixture (Phase 1)',
    status: 'SIMULATED',
    eventTimestamp: '2026-12-09T15:30:00+05:30',
  },
  {
    instrumentId: 'SIM-BSE-INFY',
    symbol: 'INFY',
    name: 'Synthetic Software Equity (Demo)',
    exchange: 'BSE',
    currency: 'INR',
    lastPrice: 1928.6,
    changePct: -0.14,
    provider: 'MockSampleFixture (Phase 1)',
    status: 'SIMULATED',
    eventTimestamp: '2026-12-09T15:30:00+05:30',
  },
];

export const PHASE1_SAMPLE_MUHURAT_SLOTS: Phase1SampleMuhuratSlot[] = [
  {
    id: 'sample-brahma',
    label: 'Brahma Muhurat (Sample Window)',
    windowIst: '05:18 – 06:06 IST',
    classification: 'Auspicious (Sample)',
    ruleVersion: 'v1.0-phase1-sample',
    rationale:
      'Illustrative sunrise-minus-96-min convention placeholder. Educational only; not a trading signal.',
  },
  {
    id: 'sample-rahu',
    label: 'Rahu Kaal (Sample Window)',
    windowIst: '10:30 – 12:00 IST',
    classification: 'Caution (Sample)',
    ruleVersion: 'v1.0-phase1-sample',
    rationale:
      'Illustrative traditional weekday slot placeholder; verified ephemeris rule engine arrives in Phase 2.',
  },
  {
    id: 'sample-abhijit',
    label: 'Abhijit Muhurat (Sample Window)',
    windowIst: '11:51 – 12:39 IST',
    classification: 'Auspicious (Sample)',
    ruleVersion: 'v1.0-phase1-sample',
    rationale:
      'Illustrative local solar-noon window placeholder. Actual calculations depend on location coordinates.',
  },
  {
    id: 'sample-amrit',
    label: 'Amrit Choghadiya (Sample Window)',
    windowIst: '13:30 – 15:00 IST',
    classification: 'Neutral (Sample)',
    ruleVersion: 'v1.0-phase1-sample',
    rationale: 'Illustrative daytime Choghadiya segment for UI verification only.',
  },
];

export const PHASE1_SAMPLE_PORTFOLIO = {
  cashBalanceInr: 1000000,
  simulatedEquityInr: 248650,
  status: 'DEMO / SIMULATED — NO REAL FUNDS',
  provider: 'MockSampleFixture (Phase 1)',
  updatedAt: '2026-12-09T15:30:00+05:30',
};
