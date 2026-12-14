'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useHydrated } from './useHydrated';

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [acceptTermsAndPrivacy, setAcceptTermsAndPrivacy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const hydrated = useHydrated();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setInfoMessage(null);
    setLoading(true);

    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'register'
          ? { name, email, password, acceptTermsAndPrivacy }
          : { email, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        error?: string;
        requiresEmailConfirmation?: boolean;
        message?: string;
      };
      if (!res.ok) {
        setError(data.error ?? 'Authentication failed. Please check your details.');
        return;
      }

      if (data.requiresEmailConfirmation) {
        setInfoMessage(
          data.message ??
            'Account created! Please check your email inbox to confirm your account, then sign in.',
        );
        return;
      }

      router.push(mode === 'register' ? '/onboarding' : '/');
      router.refresh();
    } catch {
      setError('Network error while contacting server.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-xl font-bold text-slate-900">
        {mode === 'register' ? 'Create your AstroTrade account' : 'Sign in to AstroTrade'}
      </h1>
      <p className="mt-1 text-sm text-slate-600">
        {mode === 'register'
          ? 'Informational & simulated analytics prototype. No PAN, bank, or broker credentials required.'
          : 'Access your saved birth profile, privacy consents, and synthetic analytics dashboard.'}
      </p>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      {infoMessage && (
        <div
          role="status"
          className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
        >
          {infoMessage}
        </div>
      )}

      <form method="post" onSubmit={handleSubmit} className="mt-5 space-y-4">
        {mode === 'register' && (
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-slate-700">
              Full name
            </label>
            <input
              id="name"
              name="name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aarav Sharma"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
            />
          </div>
        )}

        <div>
          <label htmlFor="email" className="block text-sm font-medium text-slate-700">
            Email address
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="password" className="block text-sm font-medium text-slate-700">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={mode === 'register' ? 8 : 1}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Your password'}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          />
        </div>

        {mode === 'register' && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <label className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-700">
              <input
                id="acceptTermsAndPrivacy"
                name="acceptTermsAndPrivacy"
                type="checkbox"
                checked={acceptTermsAndPrivacy}
                onChange={(e) => setAcceptTermsAndPrivacy(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>
                I acknowledge that AstroTrade is a <strong>DEMO / SIMULATED</strong> educational
                platform (not a SEBI-registered adviser or broker) and consent to minimal account
                processing under Policy v2026-12-v1.
              </span>
            </label>
          </div>
        )}

        <button
          type="submit"
          disabled={!hydrated || loading}
          className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {loading
            ? 'Please wait...'
            : mode === 'register'
              ? 'Create Account & Continue'
              : 'Sign In'}
        </button>
      </form>

      <p className="mt-4 text-center text-xs text-slate-600">
        {mode === 'register' ? (
          <>
            Already have an account?{' '}
            <Link href="/login" className="font-semibold text-indigo-700 hover:underline">
              Sign in
            </Link>
          </>
        ) : (
          <>
            Need an account?{' '}
            <Link href="/register" className="font-semibold text-indigo-700 hover:underline">
              Create one
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
