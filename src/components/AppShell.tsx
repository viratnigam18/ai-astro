'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  Calendar,
  Compass,
  FlaskConical,
  LayoutDashboard,
  LineChart,
  LogIn,
  LogOut,
  Menu,
  Receipt,
  ShieldAlert,
  Settings,
  UserPlus,
  X,
} from 'lucide-react';
import { StatusPill } from './StatusPill';

export interface NavUserSummary {
  id: string;
  email: string;
  name: string;
  role: 'user' | 'researcher' | 'admin';
}

const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/astrology', label: 'Astrology Profile', icon: Compass },
  { href: '/muhurta', label: 'Muhurat Calendar', icon: Calendar },
  { href: '/markets', label: 'Market Overview', icon: Activity },
  { href: '/indicators', label: 'Technical Indicators', icon: LineChart },
  { href: '/paper-trading', label: 'Paper Trading (Sim)', icon: Receipt },
  { href: '/settings', label: 'Settings & Privacy', icon: Settings },
  { href: '/research', label: 'Research Lab (Gated)', icon: FlaskConical },
];

export function AppShell({
  user,
  children,
}: {
  user: NavUserSummary | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-800 bg-slate-900 text-slate-100 lg:flex">
        <div className="border-b border-slate-800 px-5 py-5">
          <Link href="/" className="flex items-center justify-between">
            <div>
              <span className="text-base font-bold tracking-tight text-white">AstroTrade</span>
              <p className="text-xs text-slate-400">Compliance-Gated MVP</p>
            </div>
            <StatusPill label="DEMO" variant="demo" />
          </Link>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 space-y-1 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-indigo-600/20 text-white ring-1 ring-indigo-500/40'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0 text-slate-400" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4 text-xs">
          <div className="mb-3 rounded-lg border border-amber-500/30 bg-amber-950/40 p-2.5 text-amber-200">
            <p className="font-semibold">Not a Broker / Not Live</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-amber-200/80">
              Prototype / demo analytics only. No stock recommendations or live broker execution.
            </p>
          </div>
          {user ? (
            <div className="space-y-2">
              <div className="truncate">
                <p className="font-medium text-white">{user.name}</p>
                <p className="truncate text-[11px] text-slate-400">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={signingOut}
                className="flex w-full items-center justify-center gap-2 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                {signingOut ? 'Signing out...' : 'Sign out'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/login"
                className="flex items-center justify-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 font-medium text-slate-200 hover:bg-slate-700"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign in
              </Link>
              <Link
                href="/register"
                className="flex items-center justify-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1.5 font-medium text-white hover:bg-indigo-500"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Sign up
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Global Compliance Banner & Mobile Topbar */}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 lg:px-8">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label="Toggle navigation menu"
                onClick={() => setMobileOpen((prev) => !prev)}
                className="inline-flex items-center justify-center rounded-md border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
              >
                {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
              <Link href="/" className="font-bold text-slate-900 lg:hidden">
                AstroTrade
              </Link>
              <div className="hidden items-center gap-2 sm:flex">
                <ShieldAlert className="h-4 w-4 text-amber-700" />
                <span className="text-xs font-medium text-slate-700">
                  Phase 1 Safe MVP — Synthetic/Demo data only. Subject to Indian legal, vendor &amp;
                  broker review.
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <StatusPill label="DEMO / SIMULATED" variant="demo" />
              <StatusPill label="NOT A BROKER / NOT LIVE" variant="not-live" />
            </div>
          </div>

          {/* Mobile Nav Drawer */}
          {mobileOpen && (
            <div className="border-t border-slate-200 bg-slate-900 px-4 py-3 text-slate-100 lg:hidden">
              <nav aria-label="Mobile navigation" className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
                        active ? 'bg-indigo-600/30 text-white' : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
              <div className="mt-3 border-t border-slate-800 pt-3">
                {user ? (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-300">{user.email}</span>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="rounded border border-slate-700 px-2.5 py-1 text-xs text-white"
                    >
                      Sign out
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Link
                      href="/login"
                      onClick={() => setMobileOpen(false)}
                      className="flex-1 rounded bg-slate-800 py-1.5 text-center text-xs font-medium text-white"
                    >
                      Sign in
                    </Link>
                    <Link
                      href="/register"
                      onClick={() => setMobileOpen(false)}
                      className="flex-1 rounded bg-indigo-600 py-1.5 text-center text-xs font-medium text-white"
                    >
                      Sign up
                    </Link>
                  </div>
                )}
              </div>
            </div>
          )}
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 lg:px-8">{children}</main>

        <footer className="border-t border-slate-200 bg-white px-4 py-4 text-xs text-slate-500 lg:px-8">
          <div className="mx-auto flex max-w-6xl flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <p>
              AstroTrade Prototype • Educational &amp; simulated outputs only. Not SEBI-registered
              investment advice or research analysis.
            </p>
            <p>Live Broker: OFF • Public Recommendations: OFF • Market Feed: MOCK</p>
          </div>
        </footer>
      </div>
    </div>
  );
}
