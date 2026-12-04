import { ACCESS_ROLES, ROLE_PERMISSIONS } from '../config/permissions';
import { useAuth } from '../context/AuthContext';

export function usePermissions(overrideRole) {
  const { activeRole: contextRole } = useAuth();
  const resolvedRole = overrideRole ?? contextRole ?? ACCESS_ROLES.ADMIN;
  const permissions = ROLE_PERMISSIONS[resolvedRole] ?? ROLE_PERMISSIONS[ACCESS_ROLES.VIEWER];

  const canEditUserRole = (targetUser) => {
    if (!permissions.canManageUsers || !targetUser) return false;
    return targetUser.role !== ACCESS_ROLES.ADMIN;
  };

  return {
    role: resolvedRole,
    ...permissions,
    canEditUserRole,
  };
}
