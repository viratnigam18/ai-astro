import React from 'react';
import { redirect } from 'next/navigation';
import { getDb } from '@/db/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getSessionUser } from '@/modules/auth/session';
import { getConsentHistoryForUser, getLatestConsentsForUser } from '@/modules/consent/service';
import { getBirthProfileForUser } from '@/modules/privacy/service';
import {
  sbGetBirthProfile,
  sbGetConsentHistory,
  sbGetLatestConsents,
} from '@/modules/supabase/data';
import { AppShell } from '@/components/AppShell';
import { SettingsClient } from '@/components/SettingsClient';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const db = await getDb();
  const user = await getSessionUser(db);
  if (!user) {
    redirect('/login');
  }

  const [latest, history, birthProfile] = isSupabaseConfigured()
    ? await Promise.all([
        sbGetLatestConsents(user.id),
        sbGetConsentHistory(user.id),
        sbGetBirthProfile(user.id),
      ])
    : await Promise.all([
        getLatestConsentsForUser(db, user.id),
        getConsentHistoryForUser(db, user.id),
        getBirthProfileForUser(db, user.id),
      ]);

  const serializedHistory = history.map((item) => ({
    id: item.id,
    purpose: item.purpose,
    policyVersion: item.policyVersion,
    granted: item.granted,
    grantedAt: item.grantedAt.toISOString(),
    withdrawnAt: item.withdrawnAt ? item.withdrawnAt.toISOString() : null,
  }));

  return (
    <AppShell user={user}>
      <div className="space-y-5">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">Settings, Consent &amp; Privacy</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage DPDP-aligned purpose consents, download your JSON data export, or permanently
            delete your profile and account.
          </p>
        </div>

        <SettingsClient
          userEmail={user.email}
          latestConsents={{
            terms_privacy: Boolean(latest.terms_privacy?.granted),
            birth_data_processing: Boolean(latest.birth_data_processing?.granted),
            educational_analytics: Boolean(latest.educational_analytics?.granted),
          }}
          consentHistory={serializedHistory}
          hasBirthProfile={Boolean(birthProfile)}
        />
      </div>
    </AppShell>
  );
}
