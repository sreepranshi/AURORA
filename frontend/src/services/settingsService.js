const STORAGE_KEY = 'aurora_workspace_settings';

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

export function getSettings(session) {
  const defaults = {
    displayName: session?.displayName ?? 'Elena Rostova',
    userId: session?.userId ?? 'USR-ADM-014',
    email: 'e.rostova@aurora-intel.org',
    role: session?.viewRole ?? session?.role ?? 'Admin',
    hardwareMfa: true,
    sessionTimeout: '30 minutes',
    criticalAlerts: true,
    timestampStandard: 'UTC (ISO 8601)',
  };

  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const saved = JSON.parse(raw);
    return {
      ...defaults,
      ...saved,
      userId: session?.userId ?? defaults.userId,
      role: session?.viewRole ?? session?.role ?? defaults.role,
    };
  } catch {
    return defaults;
  }
}

export function saveSettings(settings) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
  return settings;
}
