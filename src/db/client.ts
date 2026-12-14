import 'server-only';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzleNodePg, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate as migrateNodePg } from 'drizzle-orm/node-postgres/migrator';
import { drizzle as drizzlePglite, type PgliteDatabase } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import { Pool } from 'pg';
import { getServerConfig } from '@/lib/env';
import * as schema from './schema';

export type AppDatabase = NodePgDatabase<typeof schema>;

interface DbHandle {
  db: AppDatabase;
  kind: 'pg' | 'pglite';
  databaseUrl: string;
  migratedPromise: Promise<void> | null;
  close: () => Promise<void>;
}

const globalForDb = globalThis as typeof globalThis & {
  __astrotradeDbHandle?: DbHandle;
};

const MIGRATIONS_FOLDER = path.resolve(process.cwd(), 'drizzle');

function resolvePgliteDir(databaseUrl: string): string | undefined {
  if (databaseUrl === 'memory://' || databaseUrl === ':memory:') {
    return undefined;
  }
  if (databaseUrl.startsWith('pglite://')) {
    const raw = databaseUrl.slice('pglite://'.length);
    return path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw);
  }
  return path.resolve(process.cwd(), '.local-pgdata');
}

export function createDbHandle(databaseUrl: string): DbHandle {
  const isPostgresUrl =
    databaseUrl.startsWith('postgresql://') || databaseUrl.startsWith('postgres://');

  if (isPostgresUrl) {
    const pool = new Pool({ connectionString: databaseUrl });
    const db = drizzleNodePg(pool, { schema });
    return {
      db,
      kind: 'pg',
      databaseUrl,
      migratedPromise: null,
      close: async () => {
        await pool.end();
      },
    };
  }

  const dataDir = resolvePgliteDir(databaseUrl);
  const pglite = dataDir ? new PGlite(dataDir) : new PGlite();
  const pgliteDb: PgliteDatabase<typeof schema> = drizzlePglite(pglite, { schema });

  return {
    db: pgliteDb as unknown as AppDatabase,
    kind: 'pglite',
    databaseUrl,
    migratedPromise: null,
    close: async () => {
      await pglite.close();
    },
  };
}

export async function runMigrationsForHandle(handle: DbHandle): Promise<void> {
  if (handle.kind === 'pg') {
    await migrateNodePg(handle.db, { migrationsFolder: MIGRATIONS_FOLDER });
  } else {
    await migratePglite(handle.db as unknown as PgliteDatabase<typeof schema>, {
      migrationsFolder: MIGRATIONS_FOLDER,
    });
  }
}

/**
 * Returns the shared application PostgreSQL database instance (automatically running
 * Drizzle migrations once per process). Supports `postgresql://` and `pglite://`.
 */
export async function getDb(): Promise<AppDatabase> {
  const { databaseUrl } = getServerConfig();
  if (
    !globalForDb.__astrotradeDbHandle ||
    globalForDb.__astrotradeDbHandle.databaseUrl !== databaseUrl
  ) {
    if (globalForDb.__astrotradeDbHandle) {
      await globalForDb.__astrotradeDbHandle.close().catch(() => undefined);
    }
    globalForDb.__astrotradeDbHandle = createDbHandle(databaseUrl);
  }

  const handle = globalForDb.__astrotradeDbHandle;
  if (!handle.migratedPromise) {
    handle.migratedPromise = runMigrationsForHandle(handle).catch((err) => {
      handle.migratedPromise = null;
      throw err;
    });
  }
  await handle.migratedPromise;
  return handle.db;
}

/**
 * Creates an isolated in-memory PostgreSQL database for unit/integration tests.
 */
export async function createIsolatedTestDb(): Promise<{
  db: AppDatabase;
  close: () => Promise<void>;
}> {
  const handle = createDbHandle('memory://');
  await runMigrationsForHandle(handle);
  return {
    db: handle.db,
    close: handle.close,
  };
}
