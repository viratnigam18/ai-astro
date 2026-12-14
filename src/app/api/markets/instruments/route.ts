import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { handleApiError } from '@/lib/http';
import {
  ensureMarketInstrumentsSeeded,
  getMarketDataProvider,
} from '@/modules/market-data/service';

export async function GET() {
  try {
    const db = await getDb();
    await ensureMarketInstrumentsSeeded(db);
    const provider = getMarketDataProvider();
    const instruments = await provider.listInstruments();
    const quotes = await Promise.all(
      instruments.map((inst) => provider.getQuote(inst.instrumentId)),
    );
    return NextResponse.json({ instruments, quotes });
  } catch (error) {
    return handleApiError(error, 'markets.instruments');
  }
}
