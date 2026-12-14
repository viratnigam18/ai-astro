import 'server-only';
import { eq } from 'drizzle-orm';
import type { AppDatabase } from '@/db/client';
import { muhurtaRuleSets, type MuhurtaRuleSetRow } from '@/db/schema';
import { MUHURTA_RULE_SETS, evaluateMuhurtaDay, type MuhurtaRequest } from './rules';

export async function ensureMuhurtaRuleSetsSeeded(db: AppDatabase): Promise<MuhurtaRuleSetRow[]> {
  for (const def of Object.values(MUHURTA_RULE_SETS)) {
    const [existing] = await db
      .select({ id: muhurtaRuleSets.id })
      .from(muhurtaRuleSets)
      .where(eq(muhurtaRuleSets.version, def.version))
      .limit(1);

    if (!existing) {
      await db.insert(muhurtaRuleSets).values({
        version: def.version,
        name: def.name,
        rationale: def.rationale,
        rulesJson: def as unknown as Record<string, unknown>,
        isActive: true,
      });
    }
  }

  return db.select().from(muhurtaRuleSets);
}

export async function evaluateAndRecordMuhurta(db: AppDatabase, input: MuhurtaRequest) {
  await ensureMuhurtaRuleSetsSeeded(db);
  return evaluateMuhurtaDay(input);
}
