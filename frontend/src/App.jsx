import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/access/ProtectedRoute';
import { ACCESS_ROLES, ROLE_DASHBOARD_ROUTES } from './config/permissions';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminManagement } from './pages/admin/AdminManagement';
import { AnalystDashboard } from './pages/analyst/AnalystDashboard';
import { Login } from './pages/auth/Login';
import { ActivityLogs } from './pages/shared/ActivityLogs';
import { Analytics } from './pages/shared/Analytics';
import { IncidentArchive } from './pages/shared/IncidentArchive';
import { IncidentDetails } from './pages/shared/IncidentDetails';
import { Settings } from './pages/shared/Settings';
import { ThreatDetails } from './pages/shared/ThreatDetails';
import { ThreatProfiles } from './pages/shared/ThreatProfiles';
import { ViewerDashboard } from './pages/viewer/ViewerDashboard';

function DashboardRedirect() {
  const { session, activeRole } = useAuth();
  if (!session) {
    return <Navigate to="/" replace />;
  }
  const target = ROLE_DASHBOARD_ROUTES[activeRole] ?? '/admin/dashboard';
  return <Navigate to={target} replace />;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/login" element={<Login />} />
          <Route path="/dashboard" element={<DashboardRedirect />} />

          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={[ACCESS_ROLES.ADMIN]}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute allowedRoles={[ACCESS_ROLES.ADMIN]}>
                <AdminManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/analyst/dashboard"
            element={
              <ProtectedRoute allowedRoles={[ACCESS_ROLES.ADMIN, ACCESS_ROLES.ANALYST]}>
                <AnalystDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/viewer/dashboard"
            element={
              <ProtectedRoute
                allowedRoles={[ACCESS_ROLES.ADMIN, ACCESS_ROLES.ANALYST, ACCESS_ROLES.VIEWER]}
              >
                <ViewerDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/threat-profiles"
            element={
              <ProtectedRoute>
                <ThreatProfiles />
              </ProtectedRoute>
            }
          />
          <Route
            path="/threat-profiles/:id"
            element={
              <ProtectedRoute>
                <ThreatDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/incident-archive"
            element={
              <ProtectedRoute>
                <IncidentArchive />
              </ProtectedRoute>
            }
          />
          <Route
            path="/incident-archive/:id"
            element={
              <ProtectedRoute>
                <IncidentDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/analytics"
            element={
              <ProtectedRoute>
                <Analytics />
              </ProtectedRoute>
            }
          />
          <Route
            path="/activity-logs"
            element={
              <ProtectedRoute allowedRoles={[ACCESS_ROLES.ADMIN, ACCESS_ROLES.ANALYST]}>
                <ActivityLogs />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <Settings />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
