export const ROUTES = {
  LOGIN: '/',
  LOGIN_ALT: '/login',
  DASHBOARD: '/dashboard',
  ADMIN_DASHBOARD: '/admin/dashboard',
  ADMIN_USERS: '/admin/users',
  ANALYST_DASHBOARD: '/analyst/dashboard',
  VIEWER_DASHBOARD: '/viewer/dashboard',
  THREAT_PROFILES: '/threat-profiles',
  THREAT_DETAILS: '/threat-profiles/:id',
  INCIDENT_ARCHIVE: '/incident-archive',
  INCIDENT_DETAILS: '/incident-archive/:id',
  ORGANISATIONS: '/organisations',
  ORGANISATION_DETAILS: '/organisations/:id',
  ORGANISATION_THREATS: '/organisations/:id/threats',
  ORGANISATION_INCIDENTS: '/organisations/:id/incidents',
  ORGANISATION_REPORT: '/organisations/:id/report',
  ANALYTICS: '/analytics',
  ACTIVITY_LOGS: '/activity-logs',
  SETTINGS: '/settings',
};

export function getOrganisationDetailsRoute(id) {
  return `/organisations/${id}`;
}

export function getOrganisationThreatsRoute(id) {
  return `/organisations/${id}/threats`;
}

export function getOrganisationIncidentsRoute(id) {
  return `/organisations/${id}/incidents`;
}

export function getOrganisationReportRoute(id) {
  return `/organisations/${id}/report`;
}
