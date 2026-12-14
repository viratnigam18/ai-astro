import { getServerConfig } from '@/lib/env';
import { ensureMarketInstrumentsSeeded } from '@/modules/market-data/service';
import { ensureMuhurtaRuleSetsSeeded } from '@/modules/muhurta/service';
import { createDbHandle, runMigrationsForHandle } from './client';

async function main(): Promise<void> {
  const { databaseUrl } = getServerConfig();
  const handle = createDbHandle(databaseUrl);
  try {
    await runMigrationsForHandle(handle);
    const ruleSets = await ensureMuhurtaRuleSetsSeeded(handle.db);
    await ensureMarketInstrumentsSeeded(handle.db);
    console.info(
      `[astrotrade:seed] Seeded ${ruleSets.length} Muhurta rule sets and synthetic NSE/BSE market instruments (${handle.kind}).`,
    );
  } finally {
    await handle.close();
  }
}

main().catch((error) => {
  console.error('[astrotrade:seed] Seed failed:', error);
  process.exit(1);
});
