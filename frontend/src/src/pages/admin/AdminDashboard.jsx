import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader } from '../../components/common/Loader';
import { StatusBanner } from '../../components/common/StatusBanner';
import { AdminLayout } from '../../components/layout/AdminLayout';
import { ACCESS_ROLES } from '../../config/permissions';
import { ROUTES } from '../../config/routes';
import { getAuditSummary } from '../../services/activityLogService';
import { buildIncidentTrendSeries, getIncidents } from '../../services/incidentService';
import { getOrganisations } from '../../services/organisationService';
import { supabase } from '../../services/supabaseClient';
import { getThreatCategoryMix, getThreatProfiles } from '../../services/threatService';
import { getUsers } from '../../services/userService';
import { DashboardOverview } from '../shared/DashboardOverview';

export function AdminDashboard() {
  const [searchQuery, setSearchQuery] = useState('');
  const [threats, setThreats] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [organisations, setOrganisations] = useState([]);
  const [users, setUsers] = useState([]);
  const [categoryMix, setCategoryMix] = useState([]);
  const [auditSummary, setAuditSummary] = useState({ lastSyncLabel: 'Live DB Sync', events24h: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setError('');
    try {
      const [tList, iList, oList, uList, mix, audit] = await Promise.all([
        getThreatProfiles(),
        getIncidents(),
        getOrganisations(),
        getUsers(),
        getThreatCategoryMix(),
        getAuditSummary(),
      ]);
      setThreats(tList);
      setIncidents(iList);
      setOrganisations(oList);
      setUsers(uList);
      setCategoryMix(mix);
      setAuditSummary(audit);
    } catch (err) {
      setError(err?.message || 'Failed to load Admin dashboard intelligence.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Admin Dashboard — AURORA Threat Database';
    loadDashboard();

    if (!supabase) return undefined;
    const channel = supabase
      .channel('aurora-admin-dashboard')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'threats' }, loadDashboard)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'incidents' }, loadDashboard)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'organisations' }, loadDashboard)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadDashboard]);

  const kpis = [
    {
      label: 'Total Threat Profiles',
      value: String(threats.length),
      delta: `${threats.filter((t) => t.severity === 'Critical').length} Critical`,
      deltaClass: 'text-error',
      icon: 'shield_lock',
      iconClass: 'text-primary',
    },
    {
      label: 'Active Incidents',
      value: String(incidents.filter((i) => i.status !== 'Resolved').length),
      delta: `${incidents.length} Total Logged`,
      deltaClass: 'text-warning',
      icon: 'warning',
      iconClass: 'text-warning',
    },
    {
      label: 'Monitored Organisations',
      value: String(organisations.length),
      delta: `${organisations.filter((o) => o.riskLevel === 'Critical').length} Critical Risk`,
      deltaClass: 'text-error',
      icon: 'corporate_fare',
      iconClass: 'text-secondary',
    },
    {
      label: 'Registered Users',
      value: String(users.length),
      delta: `${users.filter((u) => u.status === 'Active').length} Active`,
      deltaClass: 'text-success',
      icon: 'group',
      iconClass: 'text-info',
    },
  ];

  const records = useMemo(() => {
    const topThreats = threats.slice(0, 2).map((t) => ({
      id: t.id,
      type: 'threat',
      record: t.name,
      severity: t.severity,
      status: t.status,
      updated: t.lastUpdated,
    }));
    const topIncidents = incidents.slice(0, 2).map((i) => ({
      id: i.id,
      type: 'incident',
      record: i.title,
      severity: i.severity,
      status: i.status,
      updated: i.date,
    }));
    return [...topThreats, ...topIncidents];
  }, [threats, incidents]);

  const trendPoints = useMemo(() => buildIncidentTrendSeries(incidents), [incidents]);

  const quickActions = [
    {
      to: ROUTES.THREAT_PROFILES,
      label: 'Create Threat Profile',
      icon: 'add_moderator',
      primary: true,
    },
    {
      to: ROUTES.INCIDENT_ARCHIVE,
      label: 'Log Incident Record',
      icon: 'note_add',
      primary: false,
    },
    {
      to: ROUTES.ORGANISATIONS,
      label: 'Manage Organisations',
      icon: 'corporate_fare',
      primary: false,
    },
    {
      to: ROUTES.ADMIN_USERS,
      label: 'Manage System Users',
      icon: 'manage_accounts',
      primary: false,
    },
  ];

  return (
    <AdminLayout
      pageTitle="Dashboard"
      activeRole={ACCESS_ROLES.ADMIN}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      {error && <StatusBanner tone="error" message={error} />}
      {loading ? (
        <Loader label="Loading Admin Command Overview..." />
      ) : (
        <DashboardOverview
          activeRole={ACCESS_ROLES.ADMIN}
          title="Admin Command Overview"
          subtitle="Full operational command across threat profiles, monitored organisations, incident intake, and system users."
          kpis={kpis}
          tableTitle="Recently Updated Intelligence Records"
          records={records}
          trendPoints={trendPoints}
          categoryMix={categoryMix}
          auditSummary={auditSummary}
          quickActions={quickActions}
          searchQuery={searchQuery}
        />
      )}
    </AdminLayout>
  );
}
