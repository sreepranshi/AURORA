import { requireSupabase } from './supabaseClient';

export const SESSION_TIMEOUT_OPTIONS = [
  '15 minutes',
  '30 minutes',
  '60 minutes',
  '4 hours',
];

export const TIMESTAMP_STANDARDS = [
  'UTC (ISO 8601)',
  'Local Operator Time',
  'RFC 2822',
];

export async function getSettings(session) {
  const supabase = requireSupabase();
  const userId = session?.authUserId;
  if (!userId) {
    throw new Error('Authenticated user session required to load settings.');
  }

  const [{ data: profile, error: profileErr }, { data: settings, error: settingsErr }] =
    await Promise.all([
      supabase
        .from('profiles')
        .select('user_code, name, email, role')
        .eq('id', userId)
        .single(),
      supabase
        .from('user_settings')
        .select('hardware_mfa, session_timeout, critical_alerts, timestamp_standard')
        .eq('user_id', userId)
        .maybeSingle(),
    ]);

  if (profileErr || !profile) {
    throw new Error(profileErr?.message || 'Unable to load operator profile.');
  }
  if (settingsErr) {
    throw new Error(settingsErr.message || 'Unable to load workspace settings.');
  }

  return {
    displayName: profile.name,
    userId: profile.user_code,
    email: profile.email,
    role: profile.role,
    hardwareMfa: settings?.hardware_mfa ?? true,
    sessionTimeout: settings?.session_timeout ?? '30 minutes',
    criticalAlerts: settings?.critical_alerts ?? true,
    timestampStandard: settings?.timestamp_standard ?? 'UTC (ISO 8601)',
  };
}

export async function saveSettings(session, settings) {
  const supabase = requireSupabase();
  const userId = session?.authUserId;
  if (!userId) {
    throw new Error('Authenticated user session required to save settings.');
  }

  const trimmedName = String(settings.displayName ?? '').trim();
  if (!trimmedName) {
    throw new Error('Display Name is required.');
  }

  const { error: profileErr } = await supabase
    .from('profiles')
    .update({
      name: trimmedName,
      email: String(settings.email ?? '').trim().toLowerCase(),
    })
    .eq('id', userId);

  if (profileErr) {
    throw new Error(profileErr.message || 'Unable to update profile settings.');
  }

  const { error: settingsErr } = await supabase.from('user_settings').upsert(
    {
      user_id: userId,
      hardware_mfa: Boolean(settings.hardwareMfa),
      session_timeout: settings.sessionTimeout,
      critical_alerts: Boolean(settings.criticalAlerts),
      timestamp_standard: settings.timestampStandard,
    },
    { onConflict: 'user_id' }
  );

  if (settingsErr) {
    throw new Error(settingsErr.message || 'Unable to save workspace preferences.');
  }

  await supabase.rpc('write_activity_log', {
    p_action: 'Updated workspace and profile preferences',
    p_record_ref: session.userId,
    p_record_route: '/settings',
    p_activity_type: 'Record Update',
    p_tone: 'info',
  });

  return settings;
}
