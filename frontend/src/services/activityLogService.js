const STORAGE_KEY = 'aurora_activity_logs';

export const AUDIT_SUMMARY = {
  lastSyncLabel: 'Last audit sync: 2m ago',
  events24h: 186,
};

export const ACTIVITY_TYPES = ['Record Update', 'User Admin', 'Authentication', 'Export'];

export const INITIAL_ACTIVITY_LOGS = [
  {
    id: 'LOG-2026-1294',
    userName: 'Elena Rostova',
    userId: 'USR-ADM-014',
    action: 'Linked incident telemetry to threat profile',
    recordRef: 'THR-2026-041',
    recordRoute: '/threat-profiles/THR-2026-041',
    activityType: 'Record Update',
    tone: 'info',
    timestamp: '2026-11-30 14:10:22',
  },
  {
    id: 'LOG-2026-1293',
    userName: 'Marcus Vance',
    userId: 'USR-ANL-006',
    action: 'Escalated incident severity to High',
    recordRef: 'INC-2026-118',
    recordRoute: '/incident-archive/INC-2026-118',
    activityType: 'Record Update',
    tone: 'warning',
    timestamp: '2026-11-30 12:45:09',
  },
  {
    id: 'LOG-2026-1292',
    userName: 'Elena Rostova',
    userId: 'USR-ADM-014',
    action: 'Provisioned new Analyst account',
    recordRef: 'USR-ANL-028',
    recordRoute: '/admin/users',
    activityType: 'User Admin',
    tone: 'success',
    timestamp: '2026-11-30 10:12:51',
  },
  {
    id: 'LOG-2026-1291',
    userName: 'Sora Takahashi',
    userId: 'USR-VWR-019',
    action: 'Authenticated via SSO (Viewer role)',
    recordRef: 'AUTH-SESSION',
    recordRoute: null,
    activityType: 'Authentication',
    tone: 'neutral',
    timestamp: '2026-11-30 09:04:17',
  },
  {
    id: 'LOG-2026-1290',
    userName: 'Marcus Vance',
    userId: 'USR-ANL-006',
    action: 'Exported Markdown intelligence brief',
    recordRef: 'THR-2026-040',
    recordRoute: '/threat-profiles/THR-2026-040',
    activityType: 'Export',
    tone: 'info',
    timestamp: '2026-11-29 19:02:44',
  },
  {
    id: 'LOG-2026-1289',
    userName: 'Elena Rostova',
    userId: 'USR-ADM-014',
    action: 'Contained core storage encryption incident',
    recordRef: 'INC-2026-115',
    recordRoute: '/incident-archive/INC-2026-115',
    activityType: 'Record Update',
    tone: 'info',
    timestamp: '2026-11-28 21:33:12',
  },
  {
    id: 'LOG-2026-1288',
    userName: 'Elena Rostova',
    userId: 'USR-ADM-014',
    action: 'Deactivated legacy Analyst session',
    recordRef: 'USR-ANL-003',
    recordRoute: '/admin/users',
    activityType: 'User Admin',
    tone: 'success',
    timestamp: '2026-11-27 15:18:05',
  },
  {
    id: 'LOG-2026-1287',
    userName: 'Marcus Vance',
    userId: 'USR-ANL-006',
    action: 'Authenticated with Hardware FIDO2 key',
    recordRef: 'AUTH-SESSION',
    recordRoute: null,
    activityType: 'Authentication',
    tone: 'neutral',
    timestamp: '2026-11-27 08:41:59',
  },
];

export function getActivityLogs() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_ACTIVITY_LOGS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_ACTIVITY_LOGS;
  } catch {
    return INITIAL_ACTIVITY_LOGS;
  }
}
