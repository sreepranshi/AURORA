export const ACCESS_ROLES = {
  ADMIN: 'Admin',
  ANALYST: 'Analyst',
  VIEWER: 'Viewer',
};

export const ACCESS_ROLE_OPTIONS = [
  { value: ACCESS_ROLES.ADMIN, label: 'Admin — Full System & User Control' },
  { value: ACCESS_ROLES.ANALYST, label: 'Analyst — Threat & Incident Management' },
  { value: ACCESS_ROLES.VIEWER, label: 'Viewer — Read-Only Intelligence Access' },
];

export const ROLE_DASHBOARD_ROUTES = {
  [ACCESS_ROLES.ADMIN]: '/admin/dashboard',
  [ACCESS_ROLES.ANALYST]: '/analyst/dashboard',
  [ACCESS_ROLES.VIEWER]: '/viewer/dashboard',
};

export const ROLE_PERMISSIONS = {
  [ACCESS_ROLES.ADMIN]: {
    canViewUserManagement: true,
    canManageUsers: true,
    canViewActivityLogs: true,
    canCreateThreat: true,
    canLogIncident: true,
    canSwitchRolePreview: true,
    allowedRoutes: [
      '/admin/dashboard',
      '/analyst/dashboard',
      '/viewer/dashboard',
      '/admin/users',
      '/threat-profiles',
      '/incident-archive',
      '/analytics',
      '/activity-logs',
      '/settings',
    ],
  },
  [ACCESS_ROLES.ANALYST]: {
    canViewUserManagement: false,
    canManageUsers: false,
    canViewActivityLogs: true,
    canCreateThreat: true,
    canLogIncident: true,
    canSwitchRolePreview: false,
    allowedRoutes: [
      '/analyst/dashboard',
      '/threat-profiles',
      '/incident-archive',
      '/analytics',
      '/activity-logs',
      '/settings',
    ],
  },
  [ACCESS_ROLES.VIEWER]: {
    canViewUserManagement: false,
    canManageUsers: false,
    canViewActivityLogs: false,
    canCreateThreat: false,
    canLogIncident: false,
    canSwitchRolePreview: false,
    allowedRoutes: [
      '/viewer/dashboard',
      '/threat-profiles',
      '/incident-archive',
      '/analytics',
      '/settings',
    ],
  },
};
