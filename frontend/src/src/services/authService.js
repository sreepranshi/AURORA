import { ACCESS_ROLES } from '../config/permissions';
import { requireSupabase, supabase } from './supabaseClient';

const LEGACY_STORAGE_KEYS = [
  'aurora_auth_session',
  'aurora_users',
  'aurora_threat_profiles',
  'aurora_incidents',
  'aurora_organisations',
  'aurora_activity_logs',
  'aurora_workspace_settings',
  'aurora_sent_report_emails',
];

export function clearLegacyMockStorage() {
  try {
    for (const key of LEGACY_STORAGE_KEYS) {
      sessionStorage.removeItem(key);
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors in restricted browser contexts
  }
}

function buildSessionFromProfile(profile, settings = null, authenticatedAt = new Date().toISOString()) {
  if (!profile) return null;
  return {
    authUserId: profile.id,
    userId: profile.user_code,
    email: profile.email,
    role: profile.role ?? ACCESS_ROLES.VIEWER,
    status: profile.status,
    displayName: profile.name,
    initials: profile.initials,
    department: profile.department,
    lastLogin: profile.last_login_label,
    sessionTimeout: settings?.session_timeout ?? '30 minutes',
    timestampStandard: settings?.timestamp_standard ?? 'UTC (ISO 8601)',
    criticalAlerts: settings?.critical_alerts ?? true,
    hardwareMfa: settings?.hardware_mfa ?? true,
    authenticatedAt,
  };
}

async function fetchProfileAndSettings(client, userId) {
  const [{ data: profile, error: profileErr }, { data: settings }] = await Promise.all([
    client
      .from('profiles')
      .select('id, user_code, name, initials, email, role, status, status_detail, department, last_login_label')
      .eq('id', userId)
      .maybeSingle(),
    client
      .from('user_settings')
      .select('hardware_mfa, session_timeout, critical_alerts, timestamp_standard')
      .eq('user_id', userId)
      .maybeSingle(),
  ]);

  if (profileErr) {
    throw new Error('Unable to load operator profile from AURORA database.');
  }

  return { profile, settings };
}

export async function loginWithCredentials({ userId, password, role }) {
  const client = requireSupabase();
  clearLegacyMockStorage();

  const identifier = String(userId ?? '').trim();
  const { data: resolvedRows, error: resolveError } = await client.rpc('resolve_login_email', {
    p_identifier: identifier,
  });

  if (resolveError) {
    throw new Error('Authentication lookup failed. Verify Supabase configuration.');
  }

  const resolved = Array.isArray(resolvedRows) ? resolvedRows[0] : resolvedRows;
  if (!resolved?.email) {
    throw new Error('Invalid User ID or password.');
  }

  if (resolved.status === 'Deactivated') {
    throw new Error('Account is deactivated. Access has been revoked by an Administrator.');
  }

  const { data: authData, error: signInError } = await client.auth.signInWithPassword({
    email: resolved.email,
    password,
  });

  if (signInError || !authData?.user) {
    throw new Error('Invalid User ID or password.');
  }

  // Record login server-side (rejects deactivated users at DB level)
  const { data: loginProfile, error: recordError } = await client.rpc('record_user_login');
  if (recordError || !loginProfile) {
    await client.auth.signOut();
    throw new Error('Account is inactive or unauthorized.');
  }

  const { profile, settings } = await fetchProfileAndSettings(client, authData.user.id);
  if (!profile || profile.status !== 'Active') {
    await client.auth.signOut();
    throw new Error('Account is deactivated. Contact an AURORA Administrator.');
  }

  // Verify Type of Access matches authoritative database role
  if (role && role !== profile.role) {
    await client.auth.signOut();
    throw new Error(
      `Access role mismatch: account ${profile.user_code} is assigned the ${profile.role} role.`
    );
  }

  await client.rpc('write_activity_log', {
    p_action: `Authenticated via Supabase Auth (${profile.role} role)`,
    p_record_ref: 'AUTH-SESSION',
    p_record_route: null,
    p_activity_type: 'Authentication',
    p_tone: 'neutral',
  });

  return buildSessionFromProfile(profile, settings, new Date().toISOString());
}

export async function restoreAuthenticatedSession() {
  if (!supabase) return null;
  clearLegacyMockStorage();

  const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
  if (sessionErr || !sessionData?.session) {
    return null;
  }

  // Always verify user server-side (catches revoked/banned sessions immediately)
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData?.user) {
    await supabase.auth.signOut();
    return null;
  }

  try {
    const { profile, settings } = await fetchProfileAndSettings(supabase, userData.user.id);
    if (!profile || profile.status !== 'Active') {
      await supabase.auth.signOut();
      return null;
    }

    return buildSessionFromProfile(
      profile,
      settings,
      sessionData.session.user?.last_sign_in_at ?? new Date().toISOString()
    );
  } catch {
    await supabase.auth.signOut();
    return null;
  }
}

export async function logoutSession() {
  clearLegacyMockStorage();
  if (!supabase) return;

  try {
    const { data: userData } = await supabase.auth.getUser();
    if (userData?.user) {
      await supabase.rpc('write_activity_log', {
        p_action: 'Signed out of AURORA session',
        p_record_ref: 'AUTH-SESSION',
        p_record_route: null,
        p_activity_type: 'Authentication',
        p_tone: 'neutral',
      });
    }
  } catch {
    // Proceed with signOut even if audit RPC fails on an already-expired session
  }

  await supabase.auth.signOut();
}
