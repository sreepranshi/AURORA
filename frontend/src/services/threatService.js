const STORAGE_KEY = 'aurora_threat_profiles';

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

export const INITIAL_THREAT_PROFILES = [
  {
    id: 'THR-2026-041',
    name: 'Midnight Relay Credential Harvester',
    category: 'Credential Access',
    classification: 'Credential Access · APT-44',
    severity: 'Critical',
    status: 'Active',
    lastUpdated: '2026-11-30 14:10',
    confidenceIndex: 94,
    tlp: 'TLP:AMBER+STRICT',
    mitreAttack: 'T1557 · T1539',
    firstObserved: '2026-10-14 08:15 UTC',
    leadAnalyst: 'Marcus Vance (USR-ANL-006)',
    vector: 'Spear-phishing with sub-domain spoofing and short-lived TLS certificates.',
    indicators: '185.220.101.44 · relay-auth-sso[.]net',
    summary:
      'Reverse-proxy adversary-in-the-middle (AiTM) toolkit targeting enterprise SSO tokens and MFA session cookies via ephemeral cloud edge relays.',
    operationalMechanics:
      "Midnight Relay operates as a containerized Go-based reverse proxy deployed behind legitimate CDN edge nodes. When a targeted user follows a spear-phishing link, the relay dynamically mirrors the organization's identity provider login flow, captures plaintext credentials, and intercepts the resulting session cookie upon MFA completion.",
    controls: [
      {
        code: '01 · Identity',
        title: 'FIDO2 / WebAuthn',
        description:
          'Enforce phishing-resistant hardware keys; blocks origin-mismatched AiTM relays.',
      },
      {
        code: '02 · Session',
        title: 'Token Binding',
        description:
          'Bind refresh tokens to managed device certificates and anomalous ASN shifts.',
      },
      {
        code: '03 · Detection',
        title: 'JA4+ Fingerprinting',
        description:
          'Alert on mismatched client TLS fingerprints between initial auth and API replay.',
      },
    ],
    relatedIncidents: [
      {
        id: 'INC-2026-118',
        title: 'EU-West Gateway Token Replay',
        severity: 'High',
        meta: '2026-11-30 · Frankfurt, DE',
      },
      {
        id: 'INC-2026-109',
        title: 'Finance SSO Session Hijack',
        severity: 'Critical',
        meta: '2026-11-21 · London, UK',
      },
    ],
    timeline: [
      {
        timestamp: '2026-11-30 14:10 UTC',
        title: 'Correlated with INC-2026-118',
        detail: 'Elena Rostova linked EU-West token replay telemetry.',
      },
      {
        timestamp: '2026-11-22 09:40 UTC',
        title: 'Defensive Controls Updated',
        detail: 'Added JA4+ TLS fingerprint detection rule.',
      },
      {
        timestamp: '2026-10-14 08:15 UTC',
        title: 'Profile Created',
        detail: 'Initial intake by Marcus Vance after perimeter alert.',
      },
    ],
    relatedThreats: [
      { id: 'THR-2026-037', name: 'SiphonAuth OAuth Consent Phish' },
      { id: 'THR-2026-031', name: 'ShadowSession Cookie Replay' },
    ],
  },
  {
    id: 'THR-2026-040',
    name: 'KestrelLock v3 Storage Encryptor',
    category: 'Ransomware',
    classification: 'Ransomware · Extortion',
    severity: 'Critical',
    status: 'Active',
    lastUpdated: '2026-11-29 18:45',
    vector: 'ESXi & SAN snapshot encryption via compromised service accounts',
    summary:
      'Multi-threaded ransomware variant targeting hypervisor storage volumes with pre-encryption exfiltration over HTTPS.',
  },
  {
    id: 'THR-2026-039',
    name: 'ObsidianDropper Signed Binary',
    category: 'Supply Chain',
    classification: 'Supply Chain · Loader',
    severity: 'High',
    status: 'Monitoring',
    lastUpdated: '2026-11-28 09:20',
    vector: 'Trojanized CI/CD build dependency signed with leaked cert',
    summary:
      'Staged loader embedded inside developer telemetry packages, executing memory-resident beacons after 72-hour sandbox delay.',
  },
  {
    id: 'THR-2026-038',
    name: 'CVE-2026-41902 Edge Proxy Bypass',
    category: 'Zero-Day',
    classification: 'Zero-Day · Perimeter',
    severity: 'High',
    status: 'Mitigated',
    lastUpdated: '2026-11-27 16:05',
    vector: 'HTTP/2 header smuggling in perimeter reverse proxies',
    summary:
      'Authentication bypass allowing unauthenticated admin API access on unpatched edge gateways. Emergency WAF rules deployed.',
  },
  {
    id: 'THR-2026-037',
    name: 'SiphonAuth OAuth Consent Phish',
    category: 'Credential Access',
    classification: 'Credential Access · Identity',
    severity: 'Medium',
    status: 'Monitoring',
    lastUpdated: '2026-11-26 11:30',
    vector: 'Malicious multi-tenant OAuth app permission grant',
    summary:
      'Campaign requesting Mail.Read and offline_access scopes through spoofed enterprise productivity integrations.',
  },
  {
    id: 'THR-2026-036',
    name: 'Vespera DNS Tunneling Beacon',
    category: 'Command & Control',
    classification: 'Command & Control · Evasion',
    severity: 'High',
    status: 'Active',
    lastUpdated: '2026-11-25 19:12',
    vector: 'TXT record encoded C2 polling over internal resolvers',
    summary:
      'Low-and-slow DNS covert channel used for lateral tasking in segmented enclave networks.',
  },
  {
    id: 'THR-2026-035',
    name: 'GlacierVault S3 Sync Exfiltrator',
    category: 'Exfiltration',
    classification: 'Exfiltration · Cloud',
    severity: 'High',
    status: 'Monitoring',
    lastUpdated: '2026-11-24 15:40',
    vector: 'Abused IAM role chaining to external object bucket',
    summary:
      'Automated cross-account bucket replication script targeting unencrypted archival datasets.',
  },
  {
    id: 'THR-2026-034',
    name: 'BorealWiper Boot Sector Payload',
    category: 'Ransomware',
    classification: 'Ransomware · Destructive',
    severity: 'Critical',
    status: 'Mitigated',
    lastUpdated: '2026-11-23 08:15',
    vector: 'GPO-pushed destructive MBR overwrite utility',
    summary:
      'Wiper masquerading as ransomware; blocked via signed-script enforcement and SYSVOL integrity locks.',
  },
  {
    id: 'THR-2026-033',
    name: 'CobaltMirror Webhook Relay',
    category: 'Command & Control',
    classification: 'Command & Control · SaaS',
    severity: 'Medium',
    status: 'Monitoring',
    lastUpdated: '2026-11-22 13:50',
    vector: 'Abuse of legitimate collaboration webhook endpoints',
    summary:
      'Blends C2 traffic into TLS-encrypted SaaS webhook notifications to bypass egress inspection.',
  },
  {
    id: 'THR-2026-032',
    name: 'PhantomPkg Registry Typosquat',
    category: 'Supply Chain',
    classification: 'Supply Chain · Package',
    severity: 'Medium',
    status: 'Mitigated',
    lastUpdated: '2026-11-21 10:05',
    vector: 'Post-install hook harvesting .npmrc & .env tokens',
    summary:
      'Malicious package variants removed from internal artifact proxy with checksum pinning enforced.',
  },
  {
    id: 'THR-2026-031',
    name: 'ShadowSession Cookie Replay',
    category: 'Credential Access',
    classification: 'Credential Access · Session Hijack',
    severity: 'High',
    status: 'Mitigated',
    lastUpdated: '2026-11-20 17:22',
    vector: 'Exported browser session token replay across mismatched egress ASNs',
    summary:
      'Post-authentication session cookie replay framework mitigated via device-bound conditional access policies.',
  },
  {
    id: 'THR-2026-030',
    name: 'Kerberoast Shadow Ticket Spray',
    category: 'Credential Access',
    classification: 'Credential Access · AD',
    severity: 'High',
    status: 'Active',
    lastUpdated: '2026-11-19 21:08',
    vector: 'RC4 TGS ticket extraction against legacy SPNs',
    summary:
      'Targeted service account ticket harvesting followed by offline GPU cracking attempts.',
  },
  {
    id: 'THR-2026-029',
    name: 'AegisBypass EDR Unhooker',
    category: 'Zero-Day',
    classification: 'Zero-Day · Defense Evasion',
    severity: 'Medium',
    status: 'Monitoring',
    lastUpdated: '2026-11-18 14:44',
    vector: 'Direct syscall stub remapping from ntdll.dll',
    summary:
      'User-mode telemetry evasion module observed during red-team emulation and threat hunting.',
  },
  {
    id: 'THR-2026-028',
    name: 'SilentCourier Archive Stager',
    category: 'Exfiltration',
    classification: 'Exfiltration · Staging',
    severity: 'Low',
    status: 'Mitigated',
    lastUpdated: '2026-11-17 09:55',
    vector: 'Split AES-256 encrypted archives staged in temp dirs',
    summary:
      'Low-volume staging script detected and quarantined by DLP egress heuristics.',
  },
  {
    id: 'THR-2026-027',
    name: 'IronGate Firmware Persistence',
    category: 'Supply Chain',
    classification: 'Supply Chain · Hardware',
    severity: 'Critical',
    status: 'Monitoring',
    lastUpdated: '2026-11-16 12:18',
    vector: 'Unsigned BMC management controller image flash',
    summary:
      'Out-of-band management persistence implant under continuous attestation monitoring.',
  },
];

export const THREAT_CATEGORY_MIX = [
  { label: 'Credential Access', percent: 34, barClass: 'bg-primary', textClass: 'text-primary' },
  { label: 'Ransomware / Extortion', percent: 26, barClass: 'bg-secondary', textClass: 'text-secondary' },
  { label: 'Supply Chain Intrusion', percent: 22, barClass: 'bg-warning', textClass: 'text-warning' },
  { label: 'Zero-Day Exploitation', percent: 18, barClass: 'bg-error', textClass: 'text-error' },
];

export const RECENT_INTELLIGENCE_RECORDS = [
  {
    id: 'THR-2026-041',
    type: 'threat',
    record: 'Midnight Relay Credential Harvester',
    severity: 'Critical',
    status: 'Active',
    updated: '14:10 UTC',
  },
  {
    id: 'INC-2026-118',
    type: 'incident',
    record: 'EU-West Gateway Token Replay',
    severity: 'High',
    status: 'Investigating',
    updated: '12:45 UTC',
  },
  {
    id: 'THR-2026-039',
    type: 'threat',
    record: 'ObsidianDropper Signed Binary',
    severity: 'Medium',
    status: 'Mitigated',
    updated: '09:20 UTC',
  },
];

export const DASHBOARD_ROLE_DATA = {
  Admin: {
    subtitle: 'Full operational command across threat profiles, incident intake, and system users.',
    kpis: [
      {
        label: 'Total Threat Profiles',
        value: '248',
        delta: '+12 this week',
        deltaClass: 'text-success',
        icon: 'shield_lock',
        iconClass: 'text-primary',
      },
      {
        label: 'Active Incidents',
        value: '34',
        delta: '8 Critical',
        deltaClass: 'text-error',
        icon: 'warning',
        iconClass: 'text-warning',
      },
      {
        label: 'Registered Users',
        value: '42',
        delta: '38 Active',
        deltaClass: 'text-on-surface-variant',
        icon: 'group',
        iconClass: 'text-secondary',
      },
      {
        label: 'Recent Events (24h)',
        value: '186',
        delta: '100% Audited',
        deltaClass: 'text-info',
        icon: 'history',
        iconClass: 'text-info',
      },
    ],
  },
  Analyst: {
    subtitle: 'Threat intelligence triage, classification summaries, and active incident correlation.',
    kpis: [
      {
        label: 'Assigned Threat Profiles',
        value: '64',
        delta: '14 Active',
        deltaClass: 'text-primary',
        icon: 'shield_lock',
        iconClass: 'text-primary',
      },
      {
        label: 'Open Investigations',
        value: '19',
        delta: '5 High Priority',
        deltaClass: 'text-warning',
        icon: 'troubleshoot',
        iconClass: 'text-warning',
      },
      {
        label: 'Classified This Week',
        value: '27',
        delta: '+18% velocity',
        deltaClass: 'text-success',
        icon: 'fact_check',
        iconClass: 'text-secondary',
      },
      {
        label: 'Analytical Reports',
        value: '11',
        delta: 'Updated today',
        deltaClass: 'text-info',
        icon: 'monitoring',
        iconClass: 'text-info',
      },
    ],
  },
  Viewer: {
    subtitle: 'Read-only intelligence briefing: published threat profiles and verified archived incidents.',
    kpis: [
      {
        label: 'Published Threat Profiles',
        value: '214',
        delta: 'Verified',
        deltaClass: 'text-success',
        icon: 'verified_user',
        iconClass: 'text-primary',
      },
      {
        label: 'Critical Advisories',
        value: '12',
        delta: 'Active Watch',
        deltaClass: 'text-error',
        icon: 'gpp_maybe',
        iconClass: 'text-error',
      },
      {
        label: 'Archived Incidents',
        value: '418',
        delta: 'Read-only',
        deltaClass: 'text-on-surface-variant',
        icon: 'inventory_2',
        iconClass: 'text-secondary',
      },
      {
        label: 'Mitigated Rate',
        value: '91%',
        delta: '30-day avg',
        deltaClass: 'text-info',
        icon: 'check_circle',
        iconClass: 'text-info',
      },
    ],
  },
};

export function getThreatProfiles() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_THREAT_PROFILES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_THREAT_PROFILES;
  } catch {
    return INITIAL_THREAT_PROFILES;
  }
}

function enrichThreatProfile(profile) {
  if (!profile) return null;

  const defaultControls = [
    {
      code: '01 · Containment',
      title: 'Access Isolation',
      description: 'Revoke active tokens and isolate affected host or identity principals.',
    },
    {
      code: '02 · Hardening',
      title: 'Policy Enforcement',
      description: 'Apply least-privilege conditional access and egress allow-listing.',
    },
    {
      code: '03 · Telemetry',
      title: 'Continuous Detection',
      description: 'Monitor SIEM correlation alerts for matching IOCs and behavioral signatures.',
    },
  ];

  return {
    confidenceIndex: profile.confidenceIndex ?? 88,
    tlp: profile.tlp ?? 'TLP:AMBER',
    mitreAttack: profile.mitreAttack ?? 'T1078 · T1190',
    firstObserved: profile.firstObserved ?? `${profile.lastUpdated} UTC`,
    leadAnalyst: profile.leadAnalyst ?? 'Elena Rostova (USR-ADM-014)',
    indicators: profile.indicators ?? 'Pending IOC enrichment',
    operationalMechanics: profile.operationalMechanics ?? profile.summary,
    controls: profile.controls ?? defaultControls,
    relatedIncidents: profile.relatedIncidents ?? [
      {
        id: 'INC-2026-118',
        title: 'EU-West Gateway Token Replay',
        severity: 'High',
        meta: '2026-11-30 · Frankfurt, DE',
      },
    ],
    timeline: profile.timeline ?? [
      {
        timestamp: `${profile.lastUpdated} UTC`,
        title: 'Profile Updated',
        detail: 'Intelligence record verified and published to AURORA catalog.',
      },
    ],
    relatedThreats: profile.relatedThreats ?? [
      { id: 'THR-2026-041', name: 'Midnight Relay Credential Harvester' },
      { id: 'THR-2026-037', name: 'SiphonAuth OAuth Consent Phish' },
    ],
    ...profile,
  };
}

export function getThreatProfileById(id) {
  const found = getThreatProfiles().find((item) => item.id === id);
  return enrichThreatProfile(found);
}

export function updateThreatProfile(id, updates) {
  const existing = getThreatProfiles();
  const now = new Date();
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const hh = String(now.getUTCHours()).padStart(2, '0');
  const min = String(now.getUTCMinutes()).padStart(2, '0');

  let updatedRecord = null;
  const nextList = existing.map((item) => {
    if (item.id !== id) return item;
    updatedRecord = {
      ...item,
      ...updates,
      lastUpdated: `${yyyy}-${mm}-${dd} ${hh}:${min}`,
    };
    return updatedRecord;
  });

  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(nextList));
  } catch {
    // Ignore storage errors in restricted contexts
  }

  return enrichThreatProfile(updatedRecord);
}

export function createThreatProfile({ name, category, subLabel, severity, status, vector, summary }) {
  const existing = getThreatProfiles();
  const nextNumber = existing.reduce((max, item) => {
    const match = /^THR-2026-(\d+)$/.exec(item.id);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 41) + 1;

  const now = new Date();
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const hh = String(now.getUTCHours()).padStart(2, '0');
  const min = String(now.getUTCMinutes()).padStart(2, '0');

  const newProfile = {
    id: `THR-2026-${String(nextNumber).padStart(3, '0')}`,
    name: name.trim(),
    category,
    classification: subLabel?.trim() ? `${category} · ${subLabel.trim()}` : category,
    severity,
    status,
    lastUpdated: `${yyyy}-${mm}-${dd} ${hh}:${min}`,
    vector: vector?.trim() || 'Under triage analysis',
    summary:
      summary?.trim() ||
      'Newly cataloged adversary profile awaiting full indicator enrichment.',
  };

  const nextList = [newProfile, ...existing];
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(nextList));
  } catch {
    // Ignore storage errors in restricted contexts
  }
  return { newProfile, profiles: nextList };
}
