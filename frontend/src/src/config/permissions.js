import { ROUTES } from './routes';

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
  [ACCESS_ROLES.ADMIN]: ROUTES.ADMIN_DASHBOARD,
  [ACCESS_ROLES.ANALYST]: ROUTES.ANALYST_DASHBOARD,
  [ACCESS_ROLES.VIEWER]: ROUTES.VIEWER_DASHBOARD,
};

export const ROLE_PERMISSIONS = {
  [ACCESS_ROLES.ADMIN]: {
    canViewUserManagement: true,
    canManageUsers: true,
    canViewActivityLogs: true,
    canCreateThreat: true,
    canDeleteThreat: true,
    canLogIncident: true,
    canDeleteIncident: true,
    canViewOrganisations: true,
    canCreateOrganisation: true,
    canEditOrganisation: true,
    canDeleteOrganisation: true,
    canExportOrganisationReport: true,
    canEmailOrganisationReport: true,
    canSwitchRolePreview: true,
    allowedRoutes: [
      ROUTES.ADMIN_DASHBOARD,
      ROUTES.ANALYST_DASHBOARD,
      ROUTES.VIEWER_DASHBOARD,
      ROUTES.ADMIN_USERS,
      ROUTES.THREAT_PROFILES,
      ROUTES.INCIDENT_ARCHIVE,
      ROUTES.ORGANISATIONS,
      ROUTES.ANALYTICS,
      ROUTES.ACTIVITY_LOGS,
      ROUTES.SETTINGS,
    ],
  },
  [ACCESS_ROLES.ANALYST]: {
    canViewUserManagement: false,
    canManageUsers: false,
    canViewActivityLogs: true,
    canCreateThreat: true,
    canDeleteThreat: true,
    canLogIncident: true,
    canDeleteIncident: true,
    canViewOrganisations: true,
    canCreateOrganisation: true,
    canEditOrganisation: true,
    canDeleteOrganisation: false,
    canExportOrganisationReport: true,
    canEmailOrganisationReport: true,
    canSwitchRolePreview: false,
    allowedRoutes: [
      ROUTES.ANALYST_DASHBOARD,
      ROUTES.THREAT_PROFILES,
      ROUTES.INCIDENT_ARCHIVE,
      ROUTES.ORGANISATIONS,
      ROUTES.ANALYTICS,
      ROUTES.ACTIVITY_LOGS,
      ROUTES.SETTINGS,
    ],
  },
  [ACCESS_ROLES.VIEWER]: {
    canViewUserManagement: false,
    canManageUsers: false,
    canViewActivityLogs: false,
    canCreateThreat: false,
    canDeleteThreat: false,
    canLogIncident: false,
    canDeleteIncident: false,
    canViewOrganisations: true,
    canCreateOrganisation: false,
    canEditOrganisation: false,
    canDeleteOrganisation: false,
    canExportOrganisationReport: true,
    canEmailOrganisationReport: false,
    canSwitchRolePreview: false,
    allowedRoutes: [
      ROUTES.VIEWER_DASHBOARD,
      ROUTES.THREAT_PROFILES,
      ROUTES.INCIDENT_ARCHIVE,
      ROUTES.ORGANISATIONS,
      ROUTES.ANALYTICS,
      ROUTES.SETTINGS,
    ],
  },
};
