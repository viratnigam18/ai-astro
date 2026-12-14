import { getServerConfig } from '@/lib/env';
import { createDbHandle, runMigrationsForHandle } from './client';

async function main(): Promise<void> {
  const { databaseUrl } = getServerConfig();
  const handle = createDbHandle(databaseUrl);
  try {
    await runMigrationsForHandle(handle);
    console.info(`[astrotrade:db] Migrations applied successfully (${handle.kind}).`);
  } finally {
    await handle.close();
  }
}

main().catch((error) => {
  console.error('[astrotrade:db] Migration failed:', error);
  process.exit(1);
});
