import React from 'react';

type PillVariant = 'demo' | 'not-live' | 'info' | 'disabled' | 'verified';

const VARIANT_CLASSES: Record<PillVariant, string> = {
  demo: 'bg-amber-100 text-amber-900 border-amber-300',
  'not-live': 'bg-rose-50 text-rose-800 border-rose-200',
  info: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  disabled: 'bg-slate-100 text-slate-700 border-slate-300',
  verified: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

export function StatusPill({ label, variant = 'demo' }: { label: string; variant?: PillVariant }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${VARIANT_CLASSES[variant]}`}
    >
      {label}
    </span>
  );
}
