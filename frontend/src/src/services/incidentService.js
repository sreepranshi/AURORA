import { requireSupabase } from './supabaseClient';

export const INCIDENT_CLASSIFICATIONS = [
  'Session Hijacking',
  'Ransomware',
  'Credential Access',
  'Supply Chain',
  'Data Exfiltration',
  'Privilege Escalation',
];

export const INCIDENT_SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];
export const INCIDENT_STATUSES = ['Investigating', 'Contained', 'Resolved'];
export const INCIDENT_ENTITY_TYPES = [
  'Infrastructure',
  'Identity & Session',
  'Cloud & SaaS',
  'Endpoint',
  'Supply Chain',
  'Malware',
];

function mapIncidentRow(row, linkedOrgs = []) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    entityType: row.entity_type,
    classification: row.classification,
    severity: row.severity,
    status: row.status,
    date: row.incident_date,
    dateTime: row.date_time ?? `${row.incident_date} 10:00 UTC`,
    location: row.location,
    locationDetail: row.location_detail ?? row.location,
    affectedScope: row.affected_scope ?? '1 Production Cluster',
    commander: row.commander ?? 'Elena Rostova',
    responseSla: row.response_sla ?? 'Response SLA: 04h 00m remaining',
    leadAnalyst: row.lead_analyst ?? 'Elena Rostova (USR-ADM-014)',
    sourceIp: row.source_ip ?? 'Pending edge telemetry correlation',
    containmentAction: row.containment_action ?? 'Host/session isolation enforced',
    summary: row.summary ?? '',
    findings: row.findings ?? row.summary ?? '',
    linkedOrganisations: linkedOrgs,
  };
}

export async function getIncidents() {
  const supabase = requireSupabase();

  const [{ data: incidents, error: incError }, { data: orgLinks, error: linksError }] =
    await Promise.all([
      supabase
        .from('incidents')
        .select('*')
        .order('incident_date', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase
        .from('organisation_incidents')
        .select('incident_id, organisations (id, name, type, location, risk_level)'),
    ]);

  if (incError) {
    throw new Error(incError.message || 'Unable to load incident archive.');
  }

  const orgMap = new Map();
  if (!linksError && Array.isArray(orgLinks)) {
    for (const link of orgLinks) {
      if (!link.organisations) continue;
      const list = orgMap.get(link.incident_id) ?? [];
      list.push({
        id: link.organisations.id,
        name: link.organisations.name,
        type: link.organisations.type,
        location: link.organisations.location,
        riskLevel: link.organisations.risk_level,
      });
      orgMap.set(link.incident_id, list);
    }
  }

  return (incidents ?? []).map((row) => mapIncidentRow(row, orgMap.get(row.id) ?? []));
}

export async function getIncidentById(id) {
  const supabase = requireSupabase();

  const [
    { data: row, error },
    { data: threatLinks },
    { data: relatedLinks },
    { data: timelineRows },
  ] = await Promise.all([
    supabase.from('incidents').select('*').eq('id', id).maybeSingle(),
    supabase
      .from('threat_incidents')
      .select('detail, threats (id, name, severity)')
      .eq('incident_id', id),
    supabase
      .from('incident_relations')
      .select('related_incident_id, related:incidents!incident_relations_related_incident_id_fkey (id, title, status)')
      .eq('incident_id', id),
    supabase
      .from('record_timelines')
      .select('timestamp_label, title, detail, tone')
      .eq('entity_kind', 'incident')
      .eq('entity_id', id)
      .order('created_at', { ascending: false }),
  ]);

  if (error) {
    throw new Error(error.message || 'Unable to load incident details.');
  }
  if (!row) return null;

  const base = mapIncidentRow(row);
  return {
    ...base,
    relatedThreats: (threatLinks ?? [])
      .filter((item) => item.threats)
      .map((item) => ({
        id: item.threats.id,
        name: item.threats.name,
        severity: item.threats.severity,
        detail: item.detail,
      })),
    relatedIncidents: (relatedLinks ?? [])
      .map((item) => item.related)
      .filter(Boolean)
      .map((rel) => ({
        id: rel.id,
        title: rel.title,
        status: rel.status,
      })),
    timeline: (timelineRows ?? []).map((entry) => ({
      timestamp: entry.timestamp_label,
      title: entry.title,
      detail: entry.detail,
      tone: entry.tone,
    })),
  };
}

export async function createIncident({
  title,
  entityType,
  classification,
  severity,
  status,
  location,
  summary,
  organisationId,
  leadAnalyst,
}) {
  const supabase = requireSupabase();

  const { data: inserted, error } = await supabase
    .from('incidents')
    .insert({
      id: '',
      title: title.trim(),
      entity_type: entityType || INCIDENT_ENTITY_TYPES[0],
      classification,
      severity,
      status,
      location: location?.trim() || 'Global · Unassigned',
      summary:
        summary?.trim() || 'Newly logged security incident awaiting initial forensic triage.',
      ...(leadAnalyst ? { lead_analyst: leadAnalyst } : {}),
    })
    .select('*')
    .single();

  if (error || !inserted) {
    throw new Error(error?.message || 'Unable to log incident record.');
  }

  if (organisationId) {
    const { error: linkError } = await supabase.from('organisation_incidents').insert({
      organisation_id: organisationId,
      incident_id: inserted.id,
    });
    if (linkError) {
      throw new Error(linkError.message || 'Incident logged, but organisation link failed.');
    }
  }

  const incidents = await getIncidents();
  return {
    newIncident: mapIncidentRow(inserted),
    incidents,
  };
}

export async function updateIncident(id, updates) {
  const supabase = requireSupabase();

  const patch = {};
  if (updates.title !== undefined) patch.title = updates.title.trim();
  if (updates.entityType !== undefined) patch.entity_type = updates.entityType;
  if (updates.classification !== undefined) patch.classification = updates.classification;
  if (updates.severity !== undefined) patch.severity = updates.severity;
  if (updates.status !== undefined) patch.status = updates.status;
  if (updates.location !== undefined) patch.location = updates.location;
  if (updates.locationDetail !== undefined) patch.location_detail = updates.locationDetail;
  if (updates.affectedScope !== undefined) patch.affected_scope = updates.affectedScope;
  if (updates.commander !== undefined) patch.commander = updates.commander;
  if (updates.sourceIp !== undefined) patch.source_ip = updates.sourceIp;
  if (updates.containmentAction !== undefined) patch.containment_action = updates.containmentAction;
  if (updates.summary !== undefined) patch.summary = updates.summary;
  if (updates.findings !== undefined) patch.findings = updates.findings;

  const { error } = await supabase.from('incidents').update(patch).eq('id', id);
  if (error) {
    throw new Error(error.message || 'Unable to update incident record.');
  }

  return getIncidentById(id);
}

export async function deleteIncident(id) {
  const supabase = requireSupabase();
  const { error } = await supabase.from('incidents').delete().eq('id', id);
  if (error) {
    throw new Error(error.message || 'Unable to delete incident record.');
  }
  return getIncidents();
}

export async function linkRelatedIncident(incidentId, relatedIncidentId) {
  const supabase = requireSupabase();
  const { error } = await supabase.from('incident_relations').upsert(
    { incident_id: incidentId, related_incident_id: relatedIncidentId },
    { onConflict: 'incident_id,related_incident_id' }
  );
  if (error) {
    throw new Error(error.message || 'Unable to link related incident.');
  }
}

export async function getNotificationsFeed() {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('security_notifications')
    .select('id, title, detail, tone, record_route, created_at')
    .order('created_at', { ascending: false })
    .limit(6);

  if (error) {
    return [];
  }

  return (data ?? []).map((item) => {
    const dt = new Date(item.created_at);
    const label = Number.isNaN(dt.getTime())
      ? 'recent'
      : `${String(dt.getUTCHours()).padStart(2, '0')}:${String(dt.getUTCMinutes()).padStart(2, '0')} UTC`;
    return {
      id: item.id,
      title: item.title,
      detail: item.detail,
      tone: item.tone,
      recordRoute: item.record_route,
      time: label,
    };
  });
}

export function buildIncidentTrendSeries(incidents = []) {
  const byDate = new Map();
  for (const inc of incidents) {
    const dateKey = inc.date || '2026-11-30';
    const current = byDate.get(dateKey) ?? { dateKey, logged: 0, resolved: 0 };
    current.logged += 1;
    if (inc.status === 'Resolved' || inc.status === 'Mitigated' || inc.status === 'Contained') {
      current.resolved += 1;
    }
    byDate.set(dateKey, current);
  }

  const sorted = Array.from(byDate.values())
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
    .slice(-10);

  if (sorted.length === 0) {
    return [];
  }

  const maxCount = Math.max(...sorted.map((pt) => pt.logged), 4);
  const count = sorted.length;

  return sorted.map((pt, idx) => {
    const x = count === 1 ? 350 : Math.round(36 + (idx / (count - 1)) * (664 - 36));
    const loggedY = Math.round(170 - (pt.logged / maxCount) * 130);
    const resolvedY = Math.round(170 - (pt.resolved / maxCount) * 130);
    const parsed = new Date(`${pt.dateKey}T00:00:00Z`);
    const label = Number.isNaN(parsed.getTime())
      ? pt.dateKey
      : parsed.toLocaleDateString('en-US', { month: 'short', day: '2-digit', timeZone: 'UTC' });

    return {
      date: label,
      logged: pt.logged,
      resolved: pt.resolved,
      x,
      loggedY,
      resolvedY,
    };
  });
}
