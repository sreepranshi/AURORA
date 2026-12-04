export function formatThreatBriefMarkdown(profile) {
  return [
    `# ${profile.id} — ${profile.name}`,
    '',
    `- **Severity:** ${profile.severity}`,
    `- **Status:** ${profile.status}`,
    `- **Entity Type:** ${profile.entityType ?? 'Malware'}`,
    `- **Classification:** ${profile.classification}`,
    `- **Confidence Index:** ${profile.confidenceIndex}% (${profile.tlp})`,
    `- **MITRE ATT&CK:** ${profile.mitreAttack}`,
    `- **First Observed:** ${profile.firstObserved}`,
    `- **Lead Analyst:** ${profile.leadAnalyst}`,
    '',
    '## Summary',
    profile.summary,
    '',
    '## Operational Mechanics',
    profile.operationalMechanics,
    '',
    '## Primary Delivery Vector',
    profile.vector,
    '',
    '## Observed Indicators',
    profile.indicators,
  ].join('\n');
}

export function formatIncidentCaseMarkdown(incident) {
  return [
    `# ${incident.id} — ${incident.title}`,
    '',
    `- **Severity:** ${incident.severity}`,
    `- **Status:** ${incident.status}`,
    `- **Entity Type:** ${incident.entityType ?? 'Infrastructure'}`,
    `- **Classification:** ${incident.classification}`,
    `- **Date & Time:** ${incident.dateTime}`,
    `- **Location:** ${incident.locationDetail}`,
    `- **Affected Scope:** ${incident.affectedScope}`,
    `- **Incident Commander:** ${incident.commander} (${incident.responseSla})`,
    '',
    '## Summary',
    incident.summary,
    '',
    '## Incident Overview & Findings',
    incident.findings,
    '',
    `- **Source IP Observed:** ${incident.sourceIp}`,
    `- **Containment Action:** ${incident.containmentAction}`,
  ].join('\n');
}

export function formatOrganisationReportMarkdown(org) {
  const findings = (org.reportFindings ?? [])
    .map((f) => `- **${f.title}:** ${f.description}`)
    .join('\n');

  const threats = (org.associatedThreats ?? [])
    .map((t) => `| ${t.id} | ${t.name} | ${t.category} | ${t.severity} | ${t.status} |`)
    .join('\n');

  const incidents = (org.associatedIncidents ?? [])
    .map((i) => `| ${i.id} | ${i.title} | ${i.severity} | ${i.date} | ${i.status} |`)
    .join('\n');

  return [
    `# ${org.reportId ?? `RPT-2026-${org.id}-Q4`} — Intelligence Report: ${org.name}`,
    '',
    `- **Organisation ID:** ${org.id}`,
    `- **Sector Type:** ${org.type}`,
    `- **Location:** ${org.location}`,
    `- **Primary Domain:** ${org.domain}`,
    `- **Risk Assessment:** ${org.riskScore} / 100 (${org.riskLevel} Exposure Tier)`,
    `- **Active Threat Profiles:** ${org.threatCount}`,
    `- **Recorded Incidents (90d):** ${org.incidentCount}`,
    `- **Mitigation / Containment SLA:** ${org.mitigationSla}`,
    `- **Security Contact:** ${org.cisoName} (${org.contactEmail})`,
    '',
    '## Key Analytical Findings',
    findings || 'No analytical findings recorded.',
    '',
    '## Associated Threat Profiles',
    '| Threat ID | Threat Name | Category | Severity | Status |',
    '| --- | --- | --- | --- | --- |',
    threats || '| — | None | — | — | — |',
    '',
    '## Associated Incidents',
    '| Incident ID | Incident Title | Severity | Date | Status |',
    '| --- | --- | --- | --- | --- |',
    incidents || '| — | None | — | — | — |',
  ].join('\n');
}
