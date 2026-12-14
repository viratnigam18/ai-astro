import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { getDb } from '@/db/client';
import { getServerConfig } from '@/lib/env';
import { getSessionUser } from '@/modules/auth/session';
import { listResearchExperiments } from '@/modules/research-lab/service';
import { AppShell } from '@/components/AppShell';
import { ResearchLabClient } from '@/components/ResearchLabClient';
import { StatusPill } from '@/components/StatusPill';

export const dynamic = 'force-dynamic';

export default async function ResearchPage() {
  const db = await getDb();
  const user = await getSessionUser(db);
  const config = getServerConfig();
  const allowed =
    config.flags.researchLabEnabled &&
    user !== null &&
    (user.role === 'admin' || user.role === 'researcher');

  const initialItems = allowed
    ? (await listResearchExperiments(db, user)).map((item) => ({
        id: item.experiment.id,
        title: item.experiment.title,
        hypothesis: item.experiment.hypothesis,
        featureGroup: item.experiment.featureGroup,
        datasetVersion: item.experiment.datasetVersion,
        ruleVersion: item.experiment.ruleVersion,
        codeVersion: item.experiment.codeVersion,
        metrics: item.metrics,
      }))
    : [];

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="h-5 w-5 text-amber-700" />
              <h1 className="text-xl font-bold text-slate-900">Internal Research Lab</h1>
            </div>
            <StatusPill
              label={allowed ? 'EXPERIMENTAL AND NOT VALIDATED' : 'DISABLED / ADMIN ONLY'}
              variant="not-live"
            />
          </div>

          <p className="mt-2 text-sm text-slate-600">
            {allowed
              ? 'Authorized internal evaluation workspace. Walk-forward metrics include transaction-cost drag, drawdown, uncertainty, and baseline benchmarks. Never exposed as public recommendations.'
              : 'Access restricted: the Research Lab is disabled by default (RESEARCH_LAB_ENABLED=false) and hidden from ordinary user accounts. No public stock recommendations are exposed.'}
          </p>
        </div>

        {allowed && <ResearchLabClient initialItems={initialItems} />}
      </div>
    </AppShell>
  );
}
