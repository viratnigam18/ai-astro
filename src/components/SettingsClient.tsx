'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Trash2, AlertTriangle, CheckCircle2 } from 'lucide-react';

interface ConsentHistoryItem {
  id: string;
  purpose: 'terms_privacy' | 'birth_data_processing' | 'educational_analytics';
  policyVersion: string;
  granted: boolean;
  grantedAt: string;
  withdrawnAt: string | null;
}

export function SettingsClient({
  userEmail,
  latestConsents,
  consentHistory,
  hasBirthProfile,
}: {
  userEmail: string;
  latestConsents: Record<string, boolean>;
  consentHistory: ConsentHistoryItem[];
  hasBirthProfile: boolean;
}) {
  const router = useRouter();
  const [consents, setConsents] = useState(latestConsents);
  const [history, setHistory] = useState(consentHistory);
  const [birthSaved, setBirthSaved] = useState(hasBirthProfile);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [deletePassword, setDeletePassword] = useState('');
  const [deletePhrase, setDeletePhrase] = useState('');

  async function toggleConsent(
    purpose: 'terms_privacy' | 'birth_data_processing' | 'educational_analytics',
    nextGranted: boolean,
  ) {
    setBusyKey(purpose);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/privacy/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ purpose, granted: nextGranted }),
      });
      const data = (await res.json()) as {
        error?: string;
        history?: ConsentHistoryItem[];
        latest?: Record<string, { granted: boolean } | null>;
      };
      if (!res.ok) {
        setErrorMessage(data.error ?? 'Failed to update consent.');
        return;
      }
      if (data.latest) {
        setConsents({
          terms_privacy: Boolean(data.latest.terms_privacy?.granted),
          birth_data_processing: Boolean(data.latest.birth_data_processing?.granted),
          educational_analytics: Boolean(data.latest.educational_analytics?.granted),
        });
      }
      if (data.history) {
        setHistory(data.history);
      }
      setStatusMessage(
        `Consent for "${purpose}" ${nextGranted ? 'granted' : 'withdrawn'} and recorded in audit log.`,
      );
      router.refresh();
    } catch {
      setErrorMessage('Network error updating consent.');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDeleteBirthProfile() {
    setBusyKey('delete-birth');
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/profile/birth', { method: 'DELETE' });
      const data = (await res.json()) as { deleted?: boolean; error?: string };
      if (!res.ok) {
        setErrorMessage(data.error ?? 'Failed to delete birth profile.');
        return;
      }
      setBirthSaved(false);
      setStatusMessage(
        data.deleted ? 'Birth profile deleted from database.' : 'No birth profile found.',
      );
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDeleteAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusyKey('delete-account');
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/privacy/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password: deletePassword,
          confirmationPhrase: deletePhrase,
        }),
      });
      const data = (await res.json()) as { error?: string; deleted?: boolean };
      if (!res.ok) {
        setErrorMessage(data.error ?? 'Could not delete account.');
        return;
      }
      router.push('/register');
      router.refresh();
    } catch {
      setErrorMessage('Network error deleting account.');
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="space-y-6">
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}
      {statusMessage && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Consent Controls */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Purpose-Specific Privacy Consents</h2>
        <p className="mt-1 text-xs text-slate-600">
          Account: <strong>{userEmail}</strong>. Changes append a new timestamped record under
          policy <code>2026-12-v1</code>.
        </p>

        <div className="mt-4 divide-y divide-slate-100">
          {(
            [
              {
                key: 'terms_privacy',
                title: 'Scope Notice & Privacy Terms',
                desc: 'Required acknowledgement that AstroTrade is educational/simulated only.',
              },
              {
                key: 'birth_data_processing',
                title: 'Birth Details Processing (DPDP)',
                desc: 'Required before storing or updating birth date, time, and location.',
              },
              {
                key: 'educational_analytics',
                title: 'Educational Watchlist Preferences',
                desc: 'Optional saving of chart display preferences and synthetic watchlists.',
              },
            ] as const
          ).map((item) => {
            const granted = Boolean(consents[item.key]);
            return (
              <div
                key={item.key}
                className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">{item.title}</p>
                  <p className="text-xs text-slate-600">{item.desc}</p>
                </div>
                <button
                  type="button"
                  disabled={busyKey === item.key}
                  onClick={() => toggleConsent(item.key, !granted)}
                  className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    granted
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {busyKey === item.key
                    ? 'Updating...'
                    : granted
                      ? 'Granted (Click to Withdraw)'
                      : 'Withdrawn (Click to Grant)'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Data Export & Birth Profile Removal */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Your Data Export &amp; Controls</h2>
        <p className="mt-1 text-xs text-slate-600">
          Download a portable JSON copy of your profile, consent trail, birth data, and redacted
          audit events, or remove your saved birth profile immediately.
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <a
            href="/api/privacy/export"
            download="astrotrade-data-export.json"
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export My Data (JSON)
          </a>

          <button
            type="button"
            disabled={!birthSaved || busyKey === 'delete-birth'}
            onClick={handleDeleteBirthProfile}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {birthSaved ? 'Delete Saved Birth Profile' : 'No Birth Profile Stored'}
          </button>
        </div>
      </section>

      {/* Consent Audit History */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Consent History</h2>
        {history.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">No consent events recorded yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Purpose</th>
                  <th className="py-2 pr-3 font-medium">Decision</th>
                  <th className="py-2 pr-3 font-medium">Policy Version</th>
                  <th className="py-2 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 pr-3 font-mono text-slate-800">{item.purpose}</td>
                    <td className="py-2 pr-3">
                      <span
                        className={`rounded px-2 py-0.5 font-semibold ${
                          item.granted
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-rose-50 text-rose-800'
                        }`}
                      >
                        {item.granted ? 'Granted' : 'Withdrawn'}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-slate-600">{item.policyVersion}</td>
                    <td className="py-2 text-slate-600 tabular-nums">
                      {new Date(item.grantedAt).toISOString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Permanent Account Deletion */}
      <section className="rounded-xl border border-rose-200 bg-rose-50/40 p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-rose-950">Permanent Account Deletion</h2>
        <p className="mt-1 text-xs text-rose-800">
          Deletes your user account, birth details, and consent history permanently and revokes your
          session. An anonymized deletion audit event is retained for compliance traceability.
        </p>

        <form
          method="post"
          onSubmit={handleDeleteAccount}
          className="mt-4 grid gap-3 sm:grid-cols-3"
        >
          <input
            type="password"
            required
            aria-label="Current password to confirm deletion"
            placeholder="Current password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            className="rounded-lg border border-rose-300 bg-white px-3 py-2 text-sm focus:border-rose-500 focus:outline-none"
          />
          <input
            type="text"
            required
            aria-label="Type DELETE MY ACCOUNT"
            placeholder="Type DELETE MY ACCOUNT"
            value={deletePhrase}
            onChange={(e) => setDeletePhrase(e.target.value)}
            className="rounded-lg border border-rose-300 bg-white px-3 py-2 text-sm focus:border-rose-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={busyKey === 'delete-account'}
            className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
          >
            {busyKey === 'delete-account' ? 'Deleting...' : 'Delete Account Permanently'}
          </button>
        </form>
      </section>
    </div>
  );
}
