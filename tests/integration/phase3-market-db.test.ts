import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { createIsolatedTestDb, type AppDatabase } from '@/db/client';
import { indicatorSnapshots, marketInstruments } from '@/db/schema';
import { analyzeInstrumentAndPersistSnapshot } from '@/modules/technical-analysis/service';

describe('Phase 3 Integration — Market Instruments & Indicator Snapshots Persistence', () => {
  let db: AppDatabase;
  let closeDb: () => Promise<void>;

  beforeAll(async () => {
    const testDb = await createIsolatedTestDb();
    db = testDb.db;
    closeDb = testDb.close;
  });

  afterAll(async () => {
    await closeDb();
  });

  it('seeds synthetic instruments and stores deterministic indicator snapshots with provenance', async () => {
    const { series, indicators } = await analyzeInstrumentAndPersistSnapshot(db, 'NIFTY 50', {
      barsCount: 90,
    });

    expect(series.instrumentId).toBe('SIM-NSE-NIFTY50');
    expect(indicators.latest.sma).not.toBeNull();
    expect(indicators.latest.rsi).not.toBeNull();

    const instruments = await db.select().from(marketInstruments);
    expect(instruments.length).toBeGreaterThanOrEqual(5);

    const snapshots = await db
      .select()
      .from(indicatorSnapshots)
      .where(eq(indicatorSnapshots.instrumentId, 'SIM-NSE-NIFTY50'));
    expect(snapshots).toHaveLength(1);
    expect(snapshots[0]?.dataStatus).toBe('SIMULATED');
  });
});
