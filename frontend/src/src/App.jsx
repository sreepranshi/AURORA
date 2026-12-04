import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/access/ProtectedRoute';
import { Loader } from './components/common/Loader';
import { ACCESS_ROLES, ROLE_DASHBOARD_ROUTES } from './config/permissions';
import { ROUTES } from './config/routes';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminManagement } from './pages/admin/AdminManagement';
import { AnalystDashboard } from './pages/analyst/AnalystDashboard';
import { Login } from './pages/auth/Login';
import { ActivityLogs } from './pages/shared/ActivityLogs';
import { Analytics } from './pages/shared/Analytics';
import { IncidentArchive } from './pages/shared/incidents/IncidentArchive';
import { IncidentDetails } from './pages/shared/incidents/IncidentDetails';
import { Settings } from './pages/shared/Settings';
import { ThreatDetails } from './pages/shared/threats/ThreatDetails';
import { ThreatProfiles } from './pages/shared/threats/ThreatProfiles';
import { OrganisationDetails } from './pages/shared/organisations/OrganisationDetails';
import { OrganisationIncidents } from './pages/shared/organisations/OrganisationIncidents';
import { OrganisationReport } from './pages/shared/organisations/OrganisationReport';
import { OrganisationThreats } from './pages/shared/organisations/OrganisationThreats';
import { Organisations } from './pages/shared/organisations/Organisations';
import { ViewerDashboard } from './pages/viewer/ViewerDashboard';

function DashboardRedirect() {
  const { session, loading, activeRole } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <Loader label="Verifying AURORA Session..." />
      </div>
    );
  }
  if (!session) {
    return <Navigate to={ROUTES.LOGIN} replace />;
  }
  const target = ROLE_DASHBOARD_ROUTES[activeRole] ?? ROUTES.ADMIN_DASHBOARD;
  return <Navigate to={target} replace />;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path={ROUTES.LOGIN} element={<Login />} />
          <Route path={ROUTES.LOGIN_ALT} element={<Login />} />
          <Route path={ROUTES.DASHBOARD} element={<DashboardRedirect />} />

          <Route
            path={ROUTES.ADMIN_DASHBOARD}
            element={
              <ProtectedRoute allowedRoles={[ACCESS_ROLES.ADMIN]}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ADMIN_USERS}
            element={
              <ProtectedRoute allowedRoles={[ACCESS_ROLES.ADMIN]}>
                <AdminManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ANALYST_DASHBOARD}
            element={
              <ProtectedRoute allowedRoles={[ACCESS_ROLES.ANALYST]}>
                <AnalystDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.VIEWER_DASHBOARD}
            element={
              <ProtectedRoute allowedRoles={[ACCESS_ROLES.VIEWER]}>
                <ViewerDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path={ROUTES.THREAT_PROFILES}
            element={
              <ProtectedRoute>
                <ThreatProfiles />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.THREAT_DETAILS}
            element={
              <ProtectedRoute>
                <ThreatDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.INCIDENT_ARCHIVE}
            element={
              <ProtectedRoute>
                <IncidentArchive />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.INCIDENT_DETAILS}
            element={
              <ProtectedRoute>
                <IncidentDetails />
              </ProtectedRoute>
            }
          />

          <Route
            path={ROUTES.ORGANISATIONS}
            element={
              <ProtectedRoute>
                <Organisations />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ORGANISATION_DETAILS}
            element={
              <ProtectedRoute>
                <OrganisationDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ORGANISATION_THREATS}
            element={
              <ProtectedRoute>
                <OrganisationThreats />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ORGANISATION_INCIDENTS}
            element={
              <ProtectedRoute>
                <OrganisationIncidents />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ORGANISATION_REPORT}
            element={
              <ProtectedRoute>
                <OrganisationReport />
              </ProtectedRoute>
            }
          />

          <Route
            path={ROUTES.ANALYTICS}
            element={
              <ProtectedRoute>
                <Analytics />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.ACTIVITY_LOGS}
            element={
              <ProtectedRoute allowedRoles={[ACCESS_ROLES.ADMIN, ACCESS_ROLES.ANALYST]}>
                <ActivityLogs />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.SETTINGS}
            element={
              <ProtectedRoute>
                <Settings />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to={ROUTES.LOGIN} replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
