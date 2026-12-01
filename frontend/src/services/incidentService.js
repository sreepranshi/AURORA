const STORAGE_KEY = 'aurora_incidents';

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

export const INITIAL_INCIDENTS = [
  {
    id: 'INC-2026-118',
    title: 'EU-West Gateway Token Replay',
    classification: 'Session Hijacking',
    severity: 'High',
    status: 'Investigating',
    date: '2026-11-30',
    dateTime: '2026-11-30 11:42 UTC',
    location: 'Frankfurt, DE',
    locationDetail: 'Frankfurt, DE (eu-west-2)',
    affectedScope: '2 Service Accounts',
    commander: 'Elena Rostova',
    responseSla: 'Response SLA: 02h 14m remaining',
    relatedThreatId: 'THR-2026-041',
    leadAnalyst: 'Elena Rostova (USR-ADM-014)',
    sourceIp: '185.220.101.44 (ASN 205100)',
    containmentAction: 'Tokens revoked · IP range blocked',
    summary:
      'Anomalous OAuth session token replay detected against Frankfurt edge gateway following an unverified external SSO sign-in event.',
    findings:
      'Telemetry from the EU-West identity broker flagged two concurrent API sessions originating from separate autonomous systems within 90 seconds of an initial MFA challenge. Session tokens were immediately revoked and conditional access policies tightened to hardware-bound keys.',
    relatedThreats: [
      {
        id: 'THR-2026-041',
        name: 'Midnight Relay Credential Harvester',
        severity: 'Critical',
        detail: 'High-confidence TTP match on reverse-proxy AiTM signature.',
      },
    ],
    timeline: [
      {
        timestamp: '12:05 UTC',
        title: 'Attributed to THR-2026-041',
        detail: 'Marcus Vance matched JA4+ fingerprint to Midnight Relay.',
        tone: 'primary',
      },
      {
        timestamp: '11:50 UTC',
        title: 'Active Sessions Revoked',
        detail: 'Automated SOAR playbook invalidated both refresh tokens.',
        tone: 'success',
      },
      {
        timestamp: '11:42 UTC',
        title: 'Incident Logged',
        detail: 'Gateway anomaly alert escalated to High severity.',
        tone: 'warning',
      },
    ],
    relatedIncidents: [
      {
        id: 'INC-2026-109',
        title: 'Finance SSO Session Hijack',
        status: 'Resolved',
      },
    ],
  },
  {
    id: 'INC-2026-115',
    title: 'Core Storage Cluster Encryption Attempt',
    classification: 'Ransomware',
    severity: 'Critical',
    status: 'Contained',
    date: '2026-11-28',
    location: 'Virginia, US',
    relatedThreatId: 'THR-2026-040',
    leadAnalyst: 'Marcus Vance (USR-ANL-006)',
    summary:
      'Automated hypervisor isolation triggered within 90 seconds after unauthorized service-account volume mount attempts.',
  },
  {
    id: 'INC-2026-109',
    title: 'Finance SSO Session Hijack',
    classification: 'Credential Access',
    severity: 'Critical',
    status: 'Resolved',
    date: '2026-11-21',
    location: 'London, UK',
    relatedThreatId: 'THR-2026-041',
    leadAnalyst: 'Marcus Vance (USR-ANL-006)',
    summary:
      'AiTM phishing proxy intercepted two executive sessions; sessions revoked, hardware keys enforced, and relay domain sinkholed.',
  },
  {
    id: 'INC-2026-104',
    title: 'CI Runner Unsigned Artifact Pull',
    classification: 'Supply Chain',
    severity: 'Medium',
    status: 'Resolved',
    date: '2026-11-16',
    location: 'Tokyo, JP',
    relatedThreatId: 'THR-2026-039',
    leadAnalyst: 'Sora Takahashi (USR-ANL-019)',
    summary:
      'Ephemeral build runner flagged pulling an unverified dependency digest; artifact quarantined prior to staging deployment.',
  },
  {
    id: 'INC-2026-101',
    title: 'OAuth Mail Scope Consent Anomaly',
    classification: 'Credential Access',
    severity: 'High',
    status: 'Contained',
    date: '2026-11-14',
    location: 'Toronto, CA',
    relatedThreatId: 'THR-2026-037',
    leadAnalyst: 'Elena Rostova (USR-ADM-014)',
    summary:
      'Third-party enterprise app consent revoked automatically after behavioral DLP alerted on bulk inbox indexing.',
  },
  {
    id: 'INC-2026-098',
    title: 'DNS Tunneling Egress Beacon Alert',
    classification: 'Data Exfiltration',
    severity: 'High',
    status: 'Investigating',
    date: '2026-11-11',
    location: 'Singapore, SG',
    relatedThreatId: 'THR-2026-036',
    leadAnalyst: 'Marcus Vance (USR-ANL-006)',
    summary:
      'High-entropy TXT record queries observed from isolated staging subnet; resolver sinkhole active during forensics.',
  },
  {
    id: 'INC-2026-093',
    title: 'Perimeter Reverse Proxy Header Bypass',
    classification: 'Privilege Escalation',
    severity: 'High',
    status: 'Resolved',
    date: '2026-11-07',
    location: 'Dublin, IE',
    relatedThreatId: 'THR-2026-038',
    leadAnalyst: 'Elena Rostova (USR-ADM-014)',
    summary:
      'CVE-2026-41902 exploitation probe blocked at edge WAF; gateway firmware patched across all EU POPs.',
  },
  {
    id: 'INC-2026-089',
    title: 'Staging Object Bucket Cross-Sync Probe',
    classification: 'Data Exfiltration',
    severity: 'Medium',
    status: 'Resolved',
    date: '2026-11-02',
    location: 'Sydney, AU',
    relatedThreatId: 'THR-2026-035',
    leadAnalyst: 'Sora Takahashi (USR-ANL-019)',
    summary:
      'Unauthorized IAM assume-role call rejected by VPC Service Controls perimeter policy.',
  },
];

export const INCIDENT_TRENDS_30_DAYS = [
  { date: 'Nov 01', logged: 10, resolved: 6, x: 36, loggedY: 142, resolvedY: 154 },
  { date: 'Nov 04', logged: 16, resolved: 11, x: 106, loggedY: 120, resolvedY: 138 },
  { date: 'Nov 07', logged: 13, resolved: 9, x: 176, loggedY: 132, resolvedY: 145 },
  { date: 'Nov 10', logged: 24, resolved: 17, x: 246, loggedY: 92, resolvedY: 118 },
  { date: 'Nov 14', logged: 21, resolved: 16, x: 316, loggedY: 104, resolvedY: 122 },
  { date: 'Nov 17', logged: 32, resolved: 23, x: 386, loggedY: 62, resolvedY: 96 },
  { date: 'Nov 20', logged: 26, resolved: 20, x: 456, loggedY: 84, resolvedY: 108 },
  { date: 'Nov 24', logged: 35, resolved: 28, x: 526, loggedY: 48, resolvedY: 76 },
  { date: 'Nov 27', logged: 29, resolved: 24, x: 596, loggedY: 72, resolvedY: 92 },
  { date: 'Nov 30', logged: 34, resolved: 27, x: 664, loggedY: 54, resolvedY: 78 },
];

export const NOTIFICATIONS_FEED = [
  {
    id: 'NTF-01',
    title: 'Critical Threat Profile Updated',
    detail: 'THR-2026-041 Midnight Relay Harvester flagged active.',
    time: '4m ago',
    tone: 'error',
  },
  {
    id: 'NTF-02',
    title: 'Incident Escalation',
    detail: 'INC-2026-118 EU-West Token Replay under investigation.',
    time: '18m ago',
    tone: 'warning',
  },
  {
    id: 'NTF-03',
    title: 'Audit Sync Completed',
    detail: '186 telemetry events verified across cluster.',
    time: '2m ago',
    tone: 'info',
  },
];

export function getIncidents() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_INCIDENTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_INCIDENTS;
  } catch {
    return INITIAL_INCIDENTS;
  }
}

function enrichIncident(incident) {
  if (!incident) return null;

  return {
    commander: incident.commander ?? 'Elena Rostova',
    responseSla:
      incident.responseSla ??
      (incident.status === 'Resolved'
        ? 'Response SLA: Met (Closed)'
        : 'Response SLA: 04h 00m remaining'),
    dateTime: incident.dateTime ?? `${incident.date} 10:00 UTC`,
    locationDetail: incident.locationDetail ?? incident.location,
    affectedScope: incident.affectedScope ?? '1 Production Cluster',
    sourceIp: incident.sourceIp ?? 'Pending edge telemetry correlation',
    containmentAction:
      incident.containmentAction ??
      (incident.status === 'Resolved'
        ? 'Remediation verified · Policies updated'
        : 'Host/session isolation enforced'),
    findings: incident.findings ?? incident.summary,
    relatedThreats: incident.relatedThreats ?? [
      {
        id: incident.relatedThreatId ?? 'THR-2026-041',
        name: 'Correlated Adversary Profile',
        severity: incident.severity,
        detail: 'Linked via automated indicator correlation.',
      },
    ],
    timeline: incident.timeline ?? [
      {
        timestamp: `${incident.date} 10:00 UTC`,
        title: 'Incident Logged',
        detail: `Initial triage opened by ${incident.leadAnalyst ?? 'SOC Operations'}.`,
        tone: 'warning',
      },
    ],
    relatedIncidents: incident.relatedIncidents ?? [
      {
        id: 'INC-2026-118',
        title: 'EU-West Gateway Token Replay',
        status: 'Investigating',
      },
    ],
    ...incident,
  };
}

export function getIncidentById(id) {
  const found = getIncidents().find((item) => item.id === id);
  return enrichIncident(found);
}

export function updateIncident(id, updates) {
  const existing = getIncidents();
  let updatedRecord = null;

  const nextList = existing.map((item) => {
    if (item.id !== id) return item;
    updatedRecord = {
      ...item,
      ...updates,
    };
    return updatedRecord;
  });

  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(nextList));
  } catch {
    // Ignore storage errors in restricted contexts
  }

  return enrichIncident(updatedRecord);
}

export function createIncident({ title, classification, severity, status, location, summary }) {
  const existing = getIncidents();
  const nextNumber =
    existing.reduce((max, item) => {
      const match = /^INC-2026-(\d+)$/.exec(item.id);
      return match ? Math.max(max, Number(match[1])) : max;
    }, 118) + 1;

  const now = new Date();
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');

  const newIncident = {
    id: `INC-2026-${String(nextNumber).padStart(3, '0')}`,
    title: title.trim(),
    classification,
    severity,
    status,
    date: `${yyyy}-${mm}-${dd}`,
    location: location.trim() || 'Global · Unassigned',
    relatedThreatId: 'THR-2026-041',
    leadAnalyst: 'Elena Rostova (USR-ADM-014)',
    summary:
      summary.trim() || 'Newly logged security incident awaiting initial forensic triage.',
  };

  const nextList = [newIncident, ...existing];
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(nextList));
  } catch {
    // Ignore storage errors in restricted contexts
  }
  return { newIncident, incidents: nextList };
}
