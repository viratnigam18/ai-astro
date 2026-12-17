import 'server-only';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { CURRENT_POLICY_VERSION, type ConsentPurpose } from '@/modules/consent/service';
import { BirthProfileInputSchema, type BirthProfileInput } from '@/modules/privacy/schemas';

export interface AppBirthProfile {
  id: string;
  userId: string;
  birthDate: string;
  birthTime: string | null;
  timeCertainty: 'exact' | 'approximate' | 'unknown';
  birthPlace: string;
  latitude: number;
  longitude: number;
  timezone: string;
  timezoneConfirmed: boolean;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AppConsentRecord {
  id: string;
  userId: string;
  purpose: ConsentPurpose;
  policyVersion: string;
  granted: boolean;
  grantedAt: Date;
  withdrawnAt: Date | null;
  createdAt: Date;
}

function mapBirthRow(row: Record<string, unknown>): AppBirthProfile {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    birthDate: String(row.birth_date),
    birthTime: row.birth_time ? String(row.birth_time) : null,
    timeCertainty: row.time_certainty as 'exact' | 'approximate' | 'unknown',
    birthPlace: String(row.birth_place),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    timezone: String(row.timezone),
    timezoneConfirmed: Boolean(row.timezone_confirmed),
    notes: row.notes ? String(row.notes) : null,
    createdAt: new Date(String(row.created_at)),
    updatedAt: new Date(String(row.updated_at)),
  };
}

function mapConsentRow(row: Record<string, unknown>): AppConsentRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    purpose: row.purpose as ConsentPurpose,
    policyVersion: String(row.policy_version),
    granted: Boolean(row.granted),
    grantedAt: new Date(String(row.granted_at)),
    withdrawnAt: row.withdrawn_at ? new Date(String(row.withdrawn_at)) : null,
    createdAt: new Date(String(row.created_at)),
  };
}

export async function sbEnsureProfile(params: {
  id: string;
  email: string;
  name: string;
}): Promise<{ id: string; email: string; name: string; role: 'user' | 'researcher' | 'admin' }> {
  const supabase = await createSupabaseServerClient();
  const { data: existing } = await supabase
    .from('profiles')
    .select('id, email, name, role')
    .eq('id', params.id)
    .maybeSingle();

  if (existing) {
    return {
      id: existing.id,
      email: existing.email,
      name: existing.name,
      role: existing.role as 'user' | 'researcher' | 'admin',
    };
  }

  const { data: inserted, error } = await supabase
    .from('profiles')
    .insert({
      id: params.id,
      email: params.email,
      name: params.name,
      role: 'user',
    })
    .select('id, email, name, role')
    .single();

  if (error || !inserted) {
    throw new Error(error?.message ?? 'Failed to initialize Supabase user profile.');
  }

  return {
    id: inserted.id,
    email: inserted.email,
    name: inserted.name,
    role: inserted.role as 'user' | 'researcher' | 'admin',
  };
}

export async function sbRecordAudit(params: {
  actorUserId: string;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  outcome: 'success' | 'denied' | 'error';
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.from('audit_events').insert({
    actor_user_id: params.actorUserId,
    action: params.action,
    resource_type: params.resourceType,
    resource_id: params.resourceId ?? null,
    outcome: params.outcome,
    metadata_json: params.metadata ?? {},
  });
}

export async function sbRecordConsent(
  userId: string,
  purpose: ConsentPurpose,
  granted: boolean,
): Promise<AppConsentRecord> {
  const supabase = await createSupabaseServerClient();
  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from('consent_records')
    .insert({
      user_id: userId,
      purpose,
      policy_version: CURRENT_POLICY_VERSION,
      granted,
      granted_at: nowIso,
      withdrawn_at: granted ? null : nowIso,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'Failed to record consent in Supabase.');
  }

  await sbRecordAudit({
    actorUserId: userId,
    action: granted ? 'consent.granted' : 'consent.withdrawn',
    resourceType: 'consent_record',
    resourceId: String(data.id),
    outcome: 'success',
    metadata: { purpose, policyVersion: CURRENT_POLICY_VERSION, granted },
  });

  return mapConsentRow(data as Record<string, unknown>);
}

export async function sbGetConsentHistory(userId: string): Promise<AppConsentRecord[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('consent_records')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }
  return (data ?? []).map((row) => mapConsentRow(row as Record<string, unknown>));
}

export async function sbGetLatestConsents(
  userId: string,
): Promise<Record<ConsentPurpose, AppConsentRecord | null>> {
  const history = await sbGetConsentHistory(userId);
  const latest: Record<ConsentPurpose, AppConsentRecord | null> = {
    terms_privacy: null,
    birth_data_processing: null,
    educational_analytics: null,
  };
  for (const row of history) {
    if (!latest[row.purpose]) {
      latest[row.purpose] = row;
    }
  }
  return latest;
}

export async function sbGetBirthProfile(userId: string): Promise<AppBirthProfile | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('birth_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  return data ? mapBirthRow(data as Record<string, unknown>) : null;
}

export async function sbUpsertBirthProfile(
  userId: string,
  rawInput: BirthProfileInput,
): Promise<AppBirthProfile> {
  const input = BirthProfileInputSchema.parse(rawInput);

  if (input.grantBirthDataConsent) {
    await sbRecordConsent(userId, 'birth_data_processing', true);
  }

  const latest = await sbGetLatestConsents(userId);
  if (!latest.birth_data_processing?.granted) {
    throw new Error(
      'Active consent for birth data processing is required before saving birth details.',
    );
  }

  const supabase = await createSupabaseServerClient();
  const normalizedBirthTime = input.timeCertainty === 'unknown' ? null : (input.birthTime ?? null);

  const { data, error } = await supabase
    .from('birth_profiles')
    .upsert(
      {
        user_id: userId,
        birth_date: input.birthDate,
        birth_time: normalizedBirthTime,
        time_certainty: input.timeCertainty,
        birth_place: input.birthPlace,
        latitude: input.latitude,
        longitude: input.longitude,
        timezone: input.timezone,
        timezone_confirmed: input.timezoneConfirmed,
        notes: input.notes ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    )
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'Failed to save birth profile in Supabase.');
  }

  await sbRecordAudit({
    actorUserId: userId,
    action: 'birth_profile.saved',
    resourceType: 'birth_profile',
    resourceId: String(data.id),
    outcome: 'success',
    metadata: {
      timeCertainty: input.timeCertainty,
      timezone: input.timezone,
      timezoneConfirmed: input.timezoneConfirmed,
    },
  });

  return mapBirthRow(data as Record<string, unknown>);
}

export async function sbDeleteBirthProfile(userId: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('birth_profiles')
    .delete()
    .eq('user_id', userId)
    .select('id');

  if (error) {
    throw new Error(error.message);
  }

  await sbRecordAudit({
    actorUserId: userId,
    action: 'birth_profile.deleted',
    resourceType: 'birth_profile',
    resourceId: data?.[0]?.id ? String(data[0].id) : null,
    outcome: 'success',
  });

  return (data?.length ?? 0) > 0;
}

export async function sbExportUserData(userId: string) {
  const supabase = await createSupabaseServerClient();
  const [{ data: profile }, birthProfile, consentHistory, { data: audits }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, email, name, role, created_at, updated_at')
      .eq('id', userId)
      .maybeSingle(),
    sbGetBirthProfile(userId),
    sbGetConsentHistory(userId),
    supabase
      .from('audit_events')
      .select('id, action, resource_type, outcome, metadata_json, created_at')
      .eq('actor_user_id', userId)
      .order('created_at', { ascending: false })
      .limit(100),
  ]);

  await sbRecordAudit({
    actorUserId: userId,
    action: 'privacy.data_exported',
    resourceType: 'user',
    resourceId: userId,
    outcome: 'success',
  });

  return {
    exportedAt: new Date().toISOString(),
    exportFormatVersion: '1.0',
    storageBackend: 'supabase',
    account: profile,
    birthProfile,
    consentHistory,
    auditEvents: audits ?? [],
  };
}
