import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ViewerLayout } from '../../components/layout/ViewerLayout';
import { ROLE_DASHBOARD_ROUTES } from '../../config/permissions';
import { useAuth } from '../../context/AuthContext';
import { DashboardOverview } from '../shared/DashboardOverview';

export function ViewerDashboard() {
  const navigate = useNavigate();
  const { activeRole, setViewRole } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    document.title = 'Dashboard — AURORA Threat Database';
  }, []);

  const handleSwitchRole = (role) => {
    setViewRole(role);
    navigate(ROLE_DASHBOARD_ROUTES[role] ?? '/viewer/dashboard');
  };

  return (
    <ViewerLayout
      pageTitle="Dashboard"
      activeRole={activeRole}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <DashboardOverview
        activeRole={activeRole}
        onSwitchRole={handleSwitchRole}
        searchQuery={searchQuery}
      />
    </ViewerLayout>
  );
}
