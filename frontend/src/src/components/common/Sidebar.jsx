import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { ROLE_DASHBOARD_ROUTES } from '../../config/permissions';
import { ROUTES } from '../../config/routes';
import { usePermissions } from '../../hooks/usePermissions';
import { AuroraLogo } from './AuroraLogo';
import { MaterialIcon } from './MaterialIcon';

function SidebarContent({ activeRole, onLogout, onNavigate }) {
  const { canViewActivityLogs, canViewUserManagement, canViewOrganisations } =
    usePermissions(activeRole);
  const dashboardRoute = ROLE_DASHBOARD_ROUTES[activeRole] ?? ROUTES.ADMIN_DASHBOARD;

  const navItems = [
    { to: dashboardRoute, label: 'Dashboard', icon: 'dashboard', visible: true },
    { to: ROUTES.THREAT_PROFILES, label: 'Threat Profiles', icon: 'shield_lock', visible: true },
    {
      to: ROUTES.INCIDENT_ARCHIVE,
      label: 'Incident Archive',
      icon: 'folder_managed',
      visible: true,
    },
    {
      to: ROUTES.ORGANISATIONS,
      label: 'Organisations',
      icon: 'corporate_fare',
      visible: canViewOrganisations,
    },
    { to: ROUTES.ANALYTICS, label: 'Analytics', icon: 'monitoring', visible: true },
    {
      to: ROUTES.ACTIVITY_LOGS,
      label: 'Activity Logs',
      icon: 'history',
      visible: canViewActivityLogs,
    },
    {
      to: ROUTES.ADMIN_USERS,
      label: 'User Management',
      icon: 'manage_accounts',
      badge: 'Admin',
      visible: canViewUserManagement,
    },
    { to: ROUTES.SETTINGS, label: 'Settings', icon: 'tune', visible: true },
  ];

  return (
    <div className="flex flex-col justify-between h-full">
      <div className="flex flex-col">
        {/* Brand */}
        <div className="h-16 px-gutter-lg border-b border-outline-variant flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <div className="w-8 h-8 rounded-sm bg-surface-container-high border border-outline-variant flex items-center justify-center shrink-0">
              <AuroraLogo size={20} strokeWidth={2} />
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-on-surface leading-tight">
                AURORA
              </span>
              <span className="font-mono text-mono-sm text-primary leading-tight">
                Threat DB
              </span>
            </div>
          </div>

          {onNavigate && (
            <button
              type="button"
              onClick={onNavigate}
              aria-label="Close navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-sm text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors duration-state-change"
            >
              <MaterialIcon name="close" className="text-[19px]" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav aria-label="Primary Navigation" className="p-gutter-md flex flex-col gap-gutter-xs">
          {navItems
            .filter((item) => item.visible)
            .map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded-sm font-label text-label-lg transition-colors duration-state-change ${
                    isActive
                      ? 'bg-surface-container-high text-primary border border-primary/25'
                      : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface border border-transparent'
                  }`
                }
              >
                <span className="flex items-center gap-gutter-md">
                  <MaterialIcon name={item.icon} className="text-[19px]" />
                  <span>{item.label}</span>
                </span>
                {item.badge && (
                  <span className="font-mono text-mono-sm text-outline">{item.badge}</span>
                )}
              </NavLink>
            ))}
        </nav>
      </div>

      {/* Sidebar Footer */}
      <div className="p-gutter-md border-t border-outline-variant">
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-gutter-md px-gutter-md py-gutter-sm rounded-sm text-on-surface-variant hover:bg-error-container/40 hover:text-error transition-colors duration-state-change font-label text-label-lg"
        >
          <MaterialIcon name="logout" className="text-[19px]" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );
}

export function Sidebar({ activeRole, mobileOpen, onCloseMobile, onLogout }) {
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex w-[248px] shrink-0 bg-surface-container-low border-r border-outline-variant flex-col min-h-screen">
        <SidebarContent activeRole={activeRole} onLogout={onLogout} />
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation drawer"
        >
          <div
            className="fixed inset-0 bg-scrim/70"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[260px] max-w-[85vw] bg-surface-container-low border-r border-outline-variant flex flex-col h-full">
            <SidebarContent
              activeRole={activeRole}
              onLogout={onLogout}
              onNavigate={onCloseMobile}
            />
          </aside>
        </div>
      )}
    </>
  );
}
