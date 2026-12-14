import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { createIsolatedTestDb, type AppDatabase } from '@/db/client';
import { users } from '@/db/schema';
import { registerUser } from '@/modules/auth/service';
import {
  createAndRunResearchExperiment,
  listResearchExperiments,
  ResearchLabError,
} from '@/modules/research-lab/service';

describe('Phase 4 Integration — Research Lab Feature Flag & RBAC Enforcement', () => {
  let db: AppDatabase;
  let closeDb: () => Promise<void>;

  beforeAll(async () => {
    const testDb = await createIsolatedTestDb();
    db = testDb.db;
    closeDb = testDb.close;
  });

  afterAll(async () => {
    delete process.env.RESEARCH_LAB_ENABLED;
    await closeDb();
  });

  it('blocks ordinary users and blocks everyone when RESEARCH_LAB_ENABLED=false, allowing only authorized researcher when enabled', async () => {
    const ordinary = await registerUser(db, {
      name: 'Ordinary User',
      email: 'ordinary_lab@example.com',
      password: 'Password1234',
      acceptTermsAndPrivacy: true,
    });
    const researcher = await registerUser(db, {
      name: 'Internal Researcher',
      email: 'researcher_lab@example.com',
      password: 'Password1234',
      acceptTermsAndPrivacy: true,
    });
    await db.update(users).set({ role: 'researcher' }).where(eq(users.id, researcher.id));
    const researcherSession = { ...researcher, role: 'researcher' as const };

    // Default RESEARCH_LAB_ENABLED=false blocks even researcher
    process.env.RESEARCH_LAB_ENABLED = 'false';
    await expect(listResearchExperiments(db, researcherSession)).rejects.toBeInstanceOf(
      ResearchLabError,
    );

    // Enabling RESEARCH_LAB_ENABLED=true still blocks ordinary user and unauthenticated caller
    process.env.RESEARCH_LAB_ENABLED = 'true';
    await expect(listResearchExperiments(db, null)).rejects.toBeInstanceOf(ResearchLabError);
    await expect(listResearchExperiments(db, ordinary)).rejects.toBeInstanceOf(ResearchLabError);

    // Authorized researcher can persist and list experimental runs
    const created = await createAndRunResearchExperiment(db, researcherSession, {
      title: 'Synthetic Trend + Lunar Cycle Check',
      hypothesis: 'Test out-of-sample fold variance and cost drag on synthetic NIFTY50.',
      symbol: 'NIFTY50',
      featureGroup: 'combined',
    });

    expect(created.experiment.featureGroup).toBe('combined');
    expect(created.metrics.label).toBe('EXPERIMENTAL AND NOT VALIDATED');

    const listed = await listResearchExperiments(db, researcherSession);
    expect(listed).toHaveLength(1);
  });
});
