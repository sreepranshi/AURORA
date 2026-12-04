import { requireSupabase } from './supabaseClient';

export const THREAT_CATEGORIES = [
  'Credential Access',
  'Ransomware',
  'Supply Chain',
  'Zero-Day',
  'Command & Control',
  'Exfiltration',
];

export const THREAT_SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];
export const THREAT_STATUSES = ['Active', 'Monitoring', 'Mitigated'];
export const THREAT_ENTITY_TYPES = [
  'Malware',
  'Infrastructure',
  'Attack Technique',
  'Threat Actor',
  'Vulnerability',
  'Campaign',
];

function mapThreatRow(row, linkedOrgs = []) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    entityType: row.entity_type,
    category: row.category,
    classification: row.classification,
    severity: row.severity,
    status: row.status,
    lastUpdated: row.last_updated,
    confidenceIndex: row.confidence_index ?? 88,
    tlp: row.tlp ?? 'TLP:AMBER',
    mitreAttack: row.mitre_attack ?? 'T1078 · T1190',
    firstObserved: row.first_observed ?? `${row.last_updated} UTC`,
    leadAnalyst: row.lead_analyst ?? 'Elena Rostova (USR-ADM-014)',
    vector: row.vector ?? 'Under triage analysis',
    indicators: row.indicators ?? 'Pending IOC enrichment',
    summary: row.summary ?? '',
    operationalMechanics: row.operational_mechanics ?? row.summary ?? '',
    controls: Array.isArray(row.controls) ? row.controls : [],
    linkedOrganisations: linkedOrgs,
  };
}

export async function getThreatProfiles() {
  const supabase = requireSupabase();

  const [{ data: threats, error: threatsError }, { data: orgLinks, error: linksError }] =
    await Promise.all([
      supabase.from('threats').select('*').order('updated_at', { ascending: false }),
      supabase
        .from('organisation_threats')
        .select('threat_id, organisations (id, name, type, location, risk_level)'),
    ]);

  if (threatsError) {
    throw new Error(threatsError.message || 'Unable to load threat profiles.');
  }

  const orgMap = new Map();
  if (!linksError && Array.isArray(orgLinks)) {
    for (const link of orgLinks) {
      if (!link.organisations) continue;
      const list = orgMap.get(link.threat_id) ?? [];
      list.push({
        id: link.organisations.id,
        name: link.organisations.name,
        type: link.organisations.type,
        location: link.organisations.location,
        riskLevel: link.organisations.risk_level,
      });
      orgMap.set(link.threat_id, list);
    }
  }

  return (threats ?? []).map((row) => mapThreatRow(row, orgMap.get(row.id) ?? []));
}

export async function getThreatProfileById(id) {
  const supabase = requireSupabase();

  const [
    { data: row, error },
    { data: incidentLinks },
    { data: threatLinks },
    { data: timelineRows },
  ] = await Promise.all([
    supabase.from('threats').select('*').eq('id', id).maybeSingle(),
    supabase
      .from('threat_incidents')
      .select('detail, incidents (id, title, severity, incident_date, location)')
      .eq('threat_id', id),
    supabase
      .from('threat_relations')
      .select('related_threat_id, related:threats!threat_relations_related_threat_id_fkey (id, name)')
      .eq('threat_id', id),
    supabase
      .from('record_timelines')
      .select('timestamp_label, title, detail, tone')
      .eq('entity_kind', 'threat')
      .eq('entity_id', id)
      .order('created_at', { ascending: false }),
  ]);

  if (error) {
    throw new Error(error.message || 'Unable to load threat profile details.');
  }
  if (!row) return null;

  const base = mapThreatRow(row);
  return {
    ...base,
    relatedIncidents: (incidentLinks ?? [])
      .map((item) => item.incidents)
      .filter(Boolean)
      .map((inc) => ({
        id: inc.id,
        title: inc.title,
        severity: inc.severity,
        meta: `${inc.incident_date} · ${inc.location}`,
      })),
    relatedThreats: (threatLinks ?? [])
      .map((item) => item.related)
      .filter(Boolean)
      .map((rel) => ({
        id: rel.id,
        name: rel.name,
      })),
    timeline: (timelineRows ?? []).map((entry) => ({
      timestamp: entry.timestamp_label,
      title: entry.title,
      detail: entry.detail,
      tone: entry.tone,
    })),
  };
}

export async function createThreatProfile({
  name,
  entityType,
  category,
  subLabel,
  severity,
  status,
  vector,
  summary,
  organisationId,
  leadAnalyst,
}) {
  const supabase = requireSupabase();
  const classification = subLabel?.trim() ? `${category} · ${subLabel.trim()}` : category;

  const { data: inserted, error } = await supabase
    .from('threats')
    .insert({
      id: '',
      name: name.trim(),
      entity_type: entityType || THREAT_ENTITY_TYPES[0],
      category,
      classification,
      severity,
      status,
      vector: vector?.trim() || 'Under triage analysis',
      summary:
        summary?.trim() ||
        'Newly cataloged adversary profile awaiting full indicator enrichment.',
      ...(leadAnalyst ? { lead_analyst: leadAnalyst } : {}),
    })
    .select('*')
    .single();

  if (error || !inserted) {
    throw new Error(error?.message || 'Unable to create threat profile.');
  }

  if (organisationId) {
    const { error: linkError } = await supabase.from('organisation_threats').insert({
      organisation_id: organisationId,
      threat_id: inserted.id,
    });
    if (linkError) {
      throw new Error(linkError.message || 'Threat created, but organisation link failed.');
    }
  }

  const profiles = await getThreatProfiles();
  return {
    newProfile: mapThreatRow(inserted),
    profiles,
  };
}

export async function updateThreatProfile(id, updates) {
  const supabase = requireSupabase();

  const patch = {};
  if (updates.name !== undefined) patch.name = updates.name.trim();
  if (updates.entityType !== undefined) patch.entity_type = updates.entityType;
  if (updates.category !== undefined) patch.category = updates.category;
  if (updates.classification !== undefined) patch.classification = updates.classification;
  if (updates.severity !== undefined) patch.severity = updates.severity;
  if (updates.status !== undefined) patch.status = updates.status;
  if (updates.confidenceIndex !== undefined) {
    patch.confidence_index = Math.min(100, Math.max(1, Number(updates.confidenceIndex) || 88));
  }
  if (updates.tlp !== undefined) patch.tlp = updates.tlp;
  if (updates.mitreAttack !== undefined) patch.mitre_attack = updates.mitreAttack;
  if (updates.vector !== undefined) patch.vector = updates.vector;
  if (updates.indicators !== undefined) patch.indicators = updates.indicators;
  if (updates.summary !== undefined) patch.summary = updates.summary;
  if (updates.operationalMechanics !== undefined) {
    patch.operational_mechanics = updates.operationalMechanics;
  }

  const { error } = await supabase.from('threats').update(patch).eq('id', id);
  if (error) {
    throw new Error(error.message || 'Unable to update threat profile.');
  }

  return getThreatProfileById(id);
}

export async function deleteThreatProfile(id) {
  const supabase = requireSupabase();
  const { error } = await supabase.from('threats').delete().eq('id', id);
  if (error) {
    throw new Error(error.message || 'Unable to delete threat profile.');
  }
  return getThreatProfiles();
}

export async function linkThreatToIncident(threatId, incidentId, detail) {
  const supabase = requireSupabase();
  const { error } = await supabase.from('threat_incidents').upsert(
    {
      threat_id: threatId,
      incident_id: incidentId,
      detail: detail || 'Linked via analyst correlation.',
    },
    { onConflict: 'threat_id,incident_id' }
  );
  if (error) {
    throw new Error(error.message || 'Unable to link threat and incident.');
  }
}

export async function unlinkThreatFromIncident(threatId, incidentId) {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from('threat_incidents')
    .delete()
    .eq('threat_id', threatId)
    .eq('incident_id', incidentId);
  if (error) {
    throw new Error(error.message || 'Unable to unlink threat and incident.');
  }
}

export async function linkRelatedThreat(threatId, relatedThreatId) {
  const supabase = requireSupabase();
  const { error } = await supabase.from('threat_relations').upsert(
    { threat_id: threatId, related_threat_id: relatedThreatId },
    { onConflict: 'threat_id,related_threat_id' }
  );
  if (error) {
    throw new Error(error.message || 'Unable to link related threat.');
  }
}

export async function getThreatCategoryMix() {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc('get_threat_category_mix');
  if (error) {
    throw new Error(error.message || 'Unable to compute threat category mix.');
  }
  return Array.isArray(data) ? data : [];
}
