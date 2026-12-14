import React from 'react';
import { redirect } from 'next/navigation';
import { getDb } from '@/db/client';
import { getSessionUser } from '@/modules/auth/session';
import { AppShell } from '@/components/AppShell';
import { AuthForm } from '@/components/AuthForm';

export const dynamic = 'force-dynamic';

export default async function RegisterPage() {
  const db = await getDb();
  const user = await getSessionUser(db);
  if (user) {
    redirect('/');
  }

  return (
    <AppShell user={null}>
      <div className="py-6">
        <AuthForm mode="register" />
      </div>
    </AppShell>
  );
}
