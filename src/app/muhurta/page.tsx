import React from 'react';
import { getDb } from '@/db/client';
import { getSessionUser } from '@/modules/auth/session';
import { evaluateAndRecordMuhurta } from '@/modules/muhurta/service';
import { getBirthProfileForUser } from '@/modules/privacy/service';
import { AppShell } from '@/components/AppShell';
import { MuhurtaCalendarClient } from '@/components/MuhurtaCalendarClient';
import { StatusPill } from '@/components/StatusPill';

export const dynamic = 'force-dynamic';

export default async function MuhurtaPage() {
  const db = await getDb();
  const user = await getSessionUser(db);
  const profile = user ? await getBirthProfileForUser(db, user.id) : null;

  const initialEvaluation = await evaluateAndRecordMuhurta(db, {
    date: '2026-12-10',
    latitude: profile?.latitude ?? 19.076,
    longitude: profile?.longitude ?? 72.8777,
    timezone: profile?.timezone ?? 'Asia/Kolkata',
    ruleSetVersion: 'v1.1.0-extended-choghadiya',
  });

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-xl font-bold text-slate-900">Muhurat Calendar</h1>
              <p className="mt-1 text-sm text-slate-600">
                Deterministic, versioned Vedic time-window calculations anchored to local sunrise
                and sunset. Educational calendar only — never a trading recommendation.
              </p>
            </div>
            <div className="flex gap-1.5">
              <StatusPill label="DETERMINISTIC RULES" variant="info" />
              <StatusPill label="NON-FINANCIAL" variant="demo" />
            </div>
          </div>
        </section>

        <MuhurtaCalendarClient initialEvaluation={initialEvaluation} />
      </div>
    </AppShell>
  );
}
