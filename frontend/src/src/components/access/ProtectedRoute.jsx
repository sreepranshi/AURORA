import { Navigate } from 'react-router-dom';
import { ROLE_DASHBOARD_ROUTES } from '../../config/permissions';
import { useAuth } from '../../context/AuthContext';
import { Loader } from '../common/Loader';

export function ProtectedRoute({ allowedRoles, children }) {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <Loader label="Verifying AURORA Session..." />
      </div>
    );
  }

  if (!session || session.status !== 'Active') {
    return <Navigate to="/" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(session.role)) {
    const fallback = ROLE_DASHBOARD_ROUTES[session.role] ?? '/';
    return <Navigate to={fallback} replace />;
  }

  return children;
}
