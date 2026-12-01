import { ACCESS_ROLES, ROLE_PERMISSIONS } from '../config/permissions';
import { useAuth } from '../context/AuthContext';

export function usePermissions(overrideRole) {
  const { activeRole: contextRole } = useAuth();
  const resolvedRole = overrideRole ?? contextRole ?? ACCESS_ROLES.ADMIN;
  const permissions = ROLE_PERMISSIONS[resolvedRole] ?? ROLE_PERMISSIONS[ACCESS_ROLES.VIEWER];

  return {
    role: resolvedRole,
    ...permissions,
  };
}
