import React from 'react';
import Link from 'next/link';
import { getDb } from '@/db/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import type { AstrologyCalculationResult } from '@/modules/astrology/schemas';
import { listUserCalculations } from '@/modules/astrology/service';
import { getSessionUser } from '@/modules/auth/session';
import { hasActiveConsent } from '@/modules/consent/service';
import { getBirthProfileForUser } from '@/modules/privacy/service';
import { sbGetBirthProfile, sbGetLatestConsents } from '@/modules/supabase/data';
import { AppShell } from '@/components/AppShell';
import {
  AstrologyWorkbenchClient,
  type CalculationHistorySummary,
} from '@/components/AstrologyWorkbenchClient';
import { BirthProfileForm } from '@/components/BirthProfileForm';
import { StatusPill } from '@/components/StatusPill';

export const dynamic = 'force-dynamic';

export default async function AstrologyPage() {
  const db = await getDb();
  const user = await getSessionUser(db);
  const [profile, hasBirthConsent, rawHistory] = user
    ? isSupabaseConfigured()
      ? await Promise.all([
          sbGetBirthProfile(user.id),
          sbGetLatestConsents(user.id).then((c) => Boolean(c.birth_data_processing?.granted)),
          Promise.resolve([]),
        ])
      : await Promise.all([
          getBirthProfileForUser(db, user.id),
          hasActiveConsent(db, user.id, 'birth_data_processing'),
          listUserCalculations(db, user.id),
        ])
    : [null, false, []];

  const initialHistory: CalculationHistorySummary[] = rawHistory.map((row) => ({
    id: row.id,
    engineName: row.engineName,
    engineVersion: row.engineVersion,
    calculatedAt: row.calculatedAt.toISOString(),
    inputSnapshotHash: row.inputSnapshotHash,
    output: row.outputJson as unknown as AstrologyCalculationResult,
  }));

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Astrology Profile &amp; Calculation Conventions
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Reproducible Phase 2 Vedic calculation workbench using deterministic mock fixtures.
                Real Swiss Ephemeris remains gated behind licensing confirmation.
              </p>
            </div>
            <StatusPill label="PHASE 2 MOCK ENGINE" variant="demo" />
          </div>
        </section>

        {!user ? (
          <section className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              Sign in to manage your personal birth profile and run calculations
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Birth details are protected personal data and require explicit user authentication and
              DPDP processing consent.
            </p>
            <div className="mt-4 flex justify-center gap-3">
              <Link
                href="/login"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Create Account
              </Link>
            </div>
          </section>
        ) : (
          <>
            <AstrologyWorkbenchClient
              hasBirthProfile={Boolean(profile)}
              initialHistory={initialHistory}
            />
            <BirthProfileForm initialProfile={profile} hasBirthConsent={hasBirthConsent} />
          </>
        )}
      </div>
    </AppShell>
  );
}
