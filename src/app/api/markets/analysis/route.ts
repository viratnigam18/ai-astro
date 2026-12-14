import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { handleApiError } from '@/lib/http';
import { analyzeInstrumentAndPersistSnapshot } from '@/modules/technical-analysis/service';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const symbol = url.searchParams.get('symbol') ?? 'NIFTY50';
    const smaPeriod = Number(url.searchParams.get('smaPeriod') ?? 20);
    const emaPeriod = Number(url.searchParams.get('emaPeriod') ?? 20);
    const rsiPeriod = Number(url.searchParams.get('rsiPeriod') ?? 14);
    const simulateStale = url.searchParams.get('simulateStale') === 'true';
    const simulateMissingGap = url.searchParams.get('simulateMissingGap') === 'true';

    const db = await getDb();
    const { series, indicators } = await analyzeInstrumentAndPersistSnapshot(
      db,
      symbol,
      { barsCount: 90, simulateStale, simulateMissingGap },
      {
        smaPeriod: Number.isInteger(smaPeriod) && smaPeriod >= 2 ? smaPeriod : 20,
        emaPeriod: Number.isInteger(emaPeriod) && emaPeriod >= 2 ? emaPeriod : 20,
        rsiPeriod: Number.isInteger(rsiPeriod) && rsiPeriod >= 2 ? rsiPeriod : 14,
      },
    );

    return NextResponse.json({ series, indicators });
  } catch (error) {
    return handleApiError(error, 'markets.analysis');
  }
}
