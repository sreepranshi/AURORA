import { Navigate } from 'react-router-dom';
import { ROLE_DASHBOARD_ROUTES } from '../../config/permissions';
import { useAuth } from '../../context/AuthContext';

export function ProtectedRoute({ allowedRoles, children }) {
  const { session } = useAuth();

  if (!session) {
    return <Navigate to="/" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(session.role)) {
    const fallback = ROLE_DASHBOARD_ROUTES[session.role] ?? '/';
    return <Navigate to={fallback} replace />;
  }

  return children;
}
