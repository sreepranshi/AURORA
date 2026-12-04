import { requireSupabase } from './supabaseClient';

export const ACTIVITY_TYPES = ['Record Update', 'User Admin', 'Authentication', 'Export'];

function mapActivityLogRow(row) {
  return {
    id: row.id,
    userName: row.user_name,
    userId: row.user_code,
    action: row.action,
    recordRef: row.record_ref,
    recordRoute: row.record_route,
    activityType: row.activity_type,
    tone: row.tone,
    timestamp: row.timestamp_label,
    createdAt: row.created_at,
  };
}

export async function getActivityLogs() {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('activity_logs')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Unable to load activity logs.');
  }

  return (data ?? []).map(mapActivityLogRow);
}

export async function getAuditSummary() {
  const supabase = requireSupabase();
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const { count, error } = await supabase
    .from('activity_logs')
    .select('id', { count: 'exact', head: true })
    .gte('created_at', since);

  if (error) {
    // Viewers do not have SELECT permission on activity_logs via RLS
    return { lastSyncLabel: 'Live DB Sync', events24h: 0 };
  }

  return {
    lastSyncLabel: 'Live Audit Trail Synced',
    events24h: count ?? 0,
  };
}

export async function logExportEvent({ action, recordRef, recordRoute = null }) {
  try {
    const supabase = requireSupabase();
    await supabase.rpc('write_activity_log', {
      p_action: action,
      p_record_ref: recordRef,
      p_record_route: recordRoute,
      p_activity_type: 'Export',
      p_tone: 'info',
    });
  } catch {
    // Non-blocking audit log call for client downloads
  }
}
