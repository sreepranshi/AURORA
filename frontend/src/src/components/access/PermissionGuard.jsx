import { usePermissions } from '../../hooks/usePermissions';

export function PermissionGuard({ permission, overrideRole, fallback = null, children }) {
  const permissions = usePermissions(overrideRole);

  if (permission && !permissions[permission]) {
    return fallback;
  }

  return children;
}
