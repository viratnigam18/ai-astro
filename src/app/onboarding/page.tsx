import React from 'react';
import { redirect } from 'next/navigation';
import { getDb } from '@/db/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getSessionUser } from '@/modules/auth/session';
import { hasActiveConsent } from '@/modules/consent/service';
import { getBirthProfileForUser } from '@/modules/privacy/service';
import { sbGetBirthProfile, sbGetLatestConsents } from '@/modules/supabase/data';
import { AppShell } from '@/components/AppShell';
import { BirthProfileForm } from '@/components/BirthProfileForm';

export const dynamic = 'force-dynamic';

export default async function OnboardingPage() {
  const db = await getDb();
  const user = await getSessionUser(db);
  if (!user) {
    redirect('/login');
  }

  const [profile, hasBirthConsent] = isSupabaseConfigured()
    ? await Promise.all([
        sbGetBirthProfile(user.id),
        sbGetLatestConsents(user.id).then((c) => Boolean(c.birth_data_processing?.granted)),
      ])
    : await Promise.all([
        getBirthProfileForUser(db, user.id),
        hasActiveConsent(db, user.id, 'birth_data_processing'),
      ]);

  return (
    <AppShell user={user}>
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">
            Onboarding — Scope Notice &amp; Birth Details
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Welcome, <strong>{user.name}</strong>. Confirm your birthplace, coordinates, and
            historical timezone to prepare your Vedic astrology profile.
          </p>
        </div>

        <BirthProfileForm
          initialProfile={profile}
          hasBirthConsent={hasBirthConsent}
          redirectToAfterSave="/astrology"
        />
      </div>
    </AppShell>
  );
}
