import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ACCESS_ROLES } from '../../config/permissions';
import { useAuth } from '../../context/AuthContext';
import { Navbar } from '../common/Navbar';
import { Sidebar } from '../common/Sidebar';

export function DashboardShell({
  pageTitle = 'Dashboard',
  breadcrumbs,
  activeRole: activeRoleProp,
  searchQuery = '',
  onSearchChange,
  children,
}) {
  const navigate = useNavigate();
  const { session, activeRole: contextRole, logout } = useAuth();
  const activeRole = contextRole ?? activeRoleProp ?? ACCESS_ROLES.VIEWER;
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const userProfile = {
    displayName: session?.displayName ?? 'Operator',
    initials: session?.initials ?? 'AU',
    userId: session?.userId ?? '—',
  };

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-screen flex bg-surface">
      <Sidebar
        activeRole={activeRole}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        onLogout={handleLogout}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          pageTitle={pageTitle}
          breadcrumbs={breadcrumbs}
          activeRole={activeRole}
          userProfile={userProfile}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          mobileNavOpen={mobileNavOpen}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onLogout={handleLogout}
        />

        <main className="flex-1 p-page-margin flex flex-col gap-gutter-xl">
          {children}
        </main>
      </div>
    </div>
  );
}
