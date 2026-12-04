import { requireSupabase } from './supabaseClient';

export const ORGANISATION_TYPES = [
  'Financial Services',
  'Critical Infrastructure',
  'Healthcare & Bio',
  'Cloud & SaaS',
  'Logistics',
  'Defense & Aerospace',
  'Telecommunications',
];

export const ORGANISATION_RISK_LEVELS = ['Critical', 'High', 'Medium', 'Low'];
export const ORGANISATION_STATUSES = ['Monitored', 'Under Review', 'Archived'];

function buildOrganisationDerived(orgRow, associatedThreats, associatedIncidents, recentActivity = []) {
  const criticalCount = associatedThreats.filter((t) => t.severity === 'Critical').length;
  const highCount = associatedThreats.filter((t) => t.severity === 'High').length;
  const mediumCount = associatedThreats.filter((t) => t.severity === 'Medium').length;
  const lowCount = associatedThreats.filter((t) => t.severity === 'Low').length;
  const totalForPct = Math.max(1, associatedThreats.length);

  const activeInvestigations = associatedIncidents.filter(
    (i) => i.status === 'Investigating'
  ).length;
  const mitigatedIncidents = associatedIncidents.length - activeInvestigations;

  // Group linked incidents into monthly buckets for the report chart
  const monthNames = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthCounts = Object.fromEntries(monthNames.map((m) => [m, 0]));
  for (const inc of associatedIncidents) {
    if (!inc.date) continue;
    const dt = new Date(`${inc.date}T00:00:00Z`);
    if (Number.isNaN(dt.getTime())) continue;
    const label = dt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
    if (label in monthCounts) {
      monthCounts[label] += 1;
    }
  }
  const incidentTrend = monthNames.map((month) => ({ month, count: monthCounts[month] }));

  const severityBreakdown = [
    {
      label: 'Critical',
      count: criticalCount,
      percent: `${((criticalCount / totalForPct) * 100).toFixed(1)}%`,
      color: '#FFB3B0',
      dotClass: 'bg-error',
    },
    {
      label: 'High',
      count: highCount,
      percent: `${((highCount / totalForPct) * 100).toFixed(1)}%`,
      color: '#FFB778',
      dotClass: 'bg-warning',
    },
    {
      label: 'Medium',
      count: mediumCount + lowCount,
      percent: `${(((mediumCount + lowCount) / totalForPct) * 100).toFixed(1)}%`,
      color: '#5FF3EC',
      dotClass: 'bg-primary',
    },
  ];

  const reportFindings =
    Array.isArray(orgRow.report_findings) && orgRow.report_findings.length > 0
      ? orgRow.report_findings
      : [
          {
            tone: 'warning',
            icon: 'security',
            title: 'Monitoring Posture',
            description: orgRow.summary,
          },
        ];

  const fallbackActivity =
    recentActivity.length > 0
      ? recentActivity
      : [
          {
            label: `Baseline posture verified for ${orgRow.id}`,
            time: orgRow.report_date ?? 'Synced',
          },
        ];

  return {
    id: orgRow.id,
    name: orgRow.name,
    domain: orgRow.domain,
    location: orgRow.location,
    locationFull: orgRow.location_full ?? orgRow.location,
    type: orgRow.type,
    riskLevel: orgRow.risk_level,
    riskScore: orgRow.risk_score,
    status: orgRow.status,
    threatCount: associatedThreats.length,
    incidentCount: associatedIncidents.length,
    mitigationSla: orgRow.mitigation_sla ?? '91.2%',
    meanContainment: orgRow.mean_containment ?? 'Mean containment 3.4h',
    activeInvestigations,
    mitigatedIncidents,
    cisoName: orgRow.ciso_name ?? 'Security Lead Assigned',
    contactEmail: orgRow.contact_email,
    escalationLine: orgRow.escalation_line ?? '+1 800 555 0199',
    assignedAnalyst: orgRow.assigned_analyst ?? 'Elena Rostova',
    reportId: orgRow.report_id ?? `RPT-2026-${orgRow.id.replace('-', '')}-Q4`,
    reportDate: orgRow.report_date ?? 'Generated Dec 03, 2026',
    recentActivity: fallbackActivity,
    associatedThreats,
    associatedIncidents,
    severityBreakdown,
    incidentTrend,
    reportFindings,
    summary: orgRow.summary,
  };
}

export async function getOrganisations() {
  const supabase = requireSupabase();

  const [
    { data: orgRows, error: orgError },
    { data: threatLinks, error: threatErr },
    { data: incidentLinks, error: incErr },
  ] = await Promise.all([
    supabase.from('organisations').select('*').order('created_at', { ascending: false }),
    supabase
      .from('organisation_threats')
      .select('organisation_id, threats (id, name, entity_type, category, severity, status)'),
    supabase
      .from('organisation_incidents')
      .select(
        'organisation_id, incidents (id, title, entity_type, classification, severity, incident_date, status)'
      ),
  ]);

  if (orgError) {
    throw new Error(orgError.message || 'Unable to load monitored organisations.');
  }

  const threatsByOrg = new Map();
  if (!threatErr && Array.isArray(threatLinks)) {
    for (const link of threatLinks) {
      if (!link.threats) continue;
      const arr = threatsByOrg.get(link.organisation_id) ?? [];
      arr.push({
        id: link.threats.id,
        name: link.threats.name,
        entityType: link.threats.entity_type,
        category: link.threats.category,
        severity: link.threats.severity,
        status: link.threats.status,
      });
      threatsByOrg.set(link.organisation_id, arr);
    }
  }

  const incidentsByOrg = new Map();
  if (!incErr && Array.isArray(incidentLinks)) {
    for (const link of incidentLinks) {
      if (!link.incidents) continue;
      const arr = incidentsByOrg.get(link.organisation_id) ?? [];
      arr.push({
        id: link.incidents.id,
        title: link.incidents.title,
        entityType: link.incidents.entity_type,
        category: link.incidents.classification,
        severity: link.incidents.severity,
        date: link.incidents.incident_date,
        status: link.incidents.status,
      });
      incidentsByOrg.set(link.organisation_id, arr);
    }
  }

  return (orgRows ?? []).map((row) =>
    buildOrganisationDerived(row, threatsByOrg.get(row.id) ?? [], incidentsByOrg.get(row.id) ?? [])
  );
}

export async function getOrganisationById(id) {
  const supabase = requireSupabase();

  const [
    { data: orgRow, error: orgError },
    { data: threatLinks },
    { data: incidentLinks },
    { data: logs },
  ] = await Promise.all([
    supabase.from('organisations').select('*').eq('id', id).maybeSingle(),
    supabase
      .from('organisation_threats')
      .select('threats (id, name, entity_type, category, severity, status)')
      .eq('organisation_id', id),
    supabase
      .from('organisation_incidents')
      .select('incidents (id, title, entity_type, classification, severity, incident_date, status)')
      .eq('organisation_id', id),
    supabase
      .from('activity_logs')
      .select('action, timestamp_label')
      .eq('record_ref', id)
      .order('created_at', { ascending: false })
      .limit(4),
  ]);

  if (orgError) {
    throw new Error(orgError.message || 'Unable to load organisation details.');
  }
  if (!orgRow) return null;

  const associatedThreats = (threatLinks ?? [])
    .map((l) => l.threats)
    .filter(Boolean)
    .map((t) => ({
      id: t.id,
      name: t.name,
      entityType: t.entity_type,
      category: t.category,
      severity: t.severity,
      status: t.status,
    }));

  const associatedIncidents = (incidentLinks ?? [])
    .map((l) => l.incidents)
    .filter(Boolean)
    .map((i) => ({
      id: i.id,
      title: i.title,
      entityType: i.entity_type,
      category: i.classification,
      severity: i.severity,
      date: i.incident_date,
      status: i.status,
    }));

  const recentActivity = Array.isArray(logs)
    ? logs.map((l) => ({ label: l.action, time: l.timestamp_label }))
    : [];

  return buildOrganisationDerived(orgRow, associatedThreats, associatedIncidents, recentActivity);
}

export async function createOrganisation({
  name,
  domain,
  location,
  type,
  riskLevel,
  riskScore,
  status,
  contactEmail,
  summary,
}) {
  const supabase = requireSupabase();
  const clampedScore = Math.min(100, Math.max(0, Number(riskScore) || 50));
  const cleanDomain = domain?.trim() || 'unassigned.local';

  const { data: inserted, error } = await supabase
    .from('organisations')
    .insert({
      id: '',
      name: name.trim(),
      domain: cleanDomain,
      location: location?.trim() || 'Global',
      type,
      risk_level: riskLevel,
      risk_score: clampedScore,
      status,
      contact_email: contactEmail?.trim() || `security@${cleanDomain}`,
      summary:
        summary?.trim() ||
        'Newly onboarded enterprise entity awaiting initial threat correlation.',
    })
    .select('*')
    .single();

  if (error || !inserted) {
    throw new Error(error?.message || 'Unable to create organisation.');
  }

  const organisations = await getOrganisations();
  const newOrganisation =
    organisations.find((o) => o.id === inserted.id) ?? buildOrganisationDerived(inserted, [], []);
  return { newOrganisation, organisations };
}

export async function updateOrganisation(id, updates) {
  const supabase = requireSupabase();

  const patch = {};
  if (updates.name !== undefined) patch.name = updates.name.trim();
  if (updates.domain !== undefined) patch.domain = updates.domain.trim();
  if (updates.location !== undefined) patch.location = updates.location.trim();
  if (updates.type !== undefined) patch.type = updates.type;
  if (updates.riskLevel !== undefined) patch.risk_level = updates.riskLevel;
  if (updates.riskScore !== undefined) patch.risk_score = Number(updates.riskScore);
  if (updates.status !== undefined) patch.status = updates.status;
  if (updates.contactEmail !== undefined) patch.contact_email = updates.contactEmail.trim();
  if (updates.summary !== undefined) patch.summary = updates.summary.trim();

  const { error } = await supabase.from('organisations').update(patch).eq('id', id);
  if (error) {
    throw new Error(error.message || 'Unable to update organisation.');
  }

  const [updatedOrganisation, organisations] = await Promise.all([
    getOrganisationById(id),
    getOrganisations(),
  ]);
  return { updatedOrganisation, organisations };
}

export async function deleteOrganisation(id) {
  const supabase = requireSupabase();
  const { error } = await supabase.from('organisations').delete().eq('id', id);
  if (error) {
    throw new Error(error.message || 'Unable to delete organisation. Admin permission required.');
  }
  return getOrganisations();
}

export async function unlinkOrganisationThreat(orgId, threatId) {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from('organisation_threats')
    .delete()
    .eq('organisation_id', orgId)
    .eq('threat_id', threatId);
  if (error) {
    throw new Error(error.message || 'Unable to unlink threat from organisation.');
  }
  return getOrganisationById(orgId);
}

export async function unlinkOrganisationIncident(orgId, incidentId) {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from('organisation_incidents')
    .delete()
    .eq('organisation_id', orgId)
    .eq('incident_id', incidentId);
  if (error) {
    throw new Error(error.message || 'Unable to unlink incident from organisation.');
  }
  return getOrganisationById(orgId);
}

export async function linkOrganisationThreat(orgId, threatOrId) {
  const threatId = typeof threatOrId === 'string' ? threatOrId : threatOrId?.id;
  if (!orgId || !threatId) return null;
  const supabase = requireSupabase();
  const { error } = await supabase.from('organisation_threats').upsert(
    { organisation_id: orgId, threat_id: threatId },
    { onConflict: 'organisation_id,threat_id' }
  );
  if (error) {
    throw new Error(error.message || 'Unable to link threat to organisation.');
  }
  return getOrganisationById(orgId);
}

export async function linkOrganisationIncident(orgId, incidentOrId) {
  const incidentId = typeof incidentOrId === 'string' ? incidentOrId : incidentOrId?.id;
  if (!orgId || !incidentId) return null;
  const supabase = requireSupabase();
  const { error } = await supabase.from('organisation_incidents').upsert(
    { organisation_id: orgId, incident_id: incidentId },
    { onConflict: 'organisation_id,incident_id' }
  );
  if (error) {
    throw new Error(error.message || 'Unable to link incident to organisation.');
  }
  return getOrganisationById(orgId);
}

export async function getOrganisationsByThreatId(threatId) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('organisation_threats')
    .select('organisations (*)')
    .eq('threat_id', threatId);

  if (error) {
    throw new Error(error.message || 'Unable to load associated organisations.');
  }

  return (data ?? [])
    .map((row) => row.organisations)
    .filter(Boolean)
    .map((orgRow) => buildOrganisationDerived(orgRow, [], []));
}

export async function getOrganisationsByIncidentId(incidentId) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('organisation_incidents')
    .select('organisations (*)')
    .eq('incident_id', incidentId);

  if (error) {
    throw new Error(error.message || 'Unable to load associated organisations.');
  }

  return (data ?? [])
    .map((row) => row.organisations)
    .filter(Boolean)
    .map((orgRow) => buildOrganisationDerived(orgRow, [], []));
}

export function computeOrganisationMetrics(organisations) {
  const total = organisations.length;
  const activeMonitoredCount = organisations.filter((o) => o.status === 'Monitored').length;
  const criticalCount = organisations.filter((o) => o.riskLevel === 'Critical').length;
  const linkedThreatCount = organisations.reduce((sum, o) => sum + (o.threatCount ?? 0), 0);
  const sectorCount = new Set(organisations.map((o) => o.type)).size;
  const meanRiskScore =
    total > 0
      ? (organisations.reduce((sum, o) => sum + (Number(o.riskScore) || 0), 0) / total).toFixed(1)
      : '0.0';

  return {
    total,
    activeMonitoredCount,
    criticalCount,
    linkedThreatCount,
    sectorCount,
    meanRiskScore,
  };
}
