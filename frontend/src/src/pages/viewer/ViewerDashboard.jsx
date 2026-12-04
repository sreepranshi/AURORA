import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader } from '../../components/common/Loader';
import { StatusBanner } from '../../components/common/StatusBanner';
import { ViewerLayout } from '../../components/layout/ViewerLayout';
import { ACCESS_ROLES } from '../../config/permissions';
import { ROUTES } from '../../config/routes';
import { buildIncidentTrendSeries, getIncidents } from '../../services/incidentService';
import { getOrganisations } from '../../services/organisationService';
import { getThreatCategoryMix, getThreatProfiles } from '../../services/threatService';
import { DashboardOverview } from '../shared/DashboardOverview';

export function ViewerDashboard() {
  const [searchQuery, setSearchQuery] = useState('');
  const [threats, setThreats] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [organisations, setOrganisations] = useState([]);
  const [categoryMix, setCategoryMix] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setError('');
    try {
      const [tList, iList, oList, mix] = await Promise.all([
        getThreatProfiles(),
        getIncidents(),
        getOrganisations(),
        getThreatCategoryMix(),
      ]);
      setThreats(tList);
      setIncidents(iList);
      setOrganisations(oList);
      setCategoryMix(mix);
    } catch (err) {
      setError(err?.message || 'Failed to load intelligence briefing.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Viewer Dashboard — AURORA Threat Database';
    loadDashboard();
  }, [loadDashboard]);

  const mitigatedCount = incidents.filter(
    (i) => i.status === 'Resolved' || i.status === 'Mitigated' || i.status === 'Contained'
  ).length;
  const mitigatedRate =
    incidents.length > 0 ? `${Math.round((mitigatedCount / incidents.length) * 100)}%` : '0%';

  const kpis = [
    {
      label: 'Published Threat Profiles',
      value: String(threats.length),
      delta: 'Verified Catalog',
      deltaClass: 'text-success',
      icon: 'verified_user',
      iconClass: 'text-primary',
    },
    {
      label: 'Critical Advisories',
      value: String(threats.filter((t) => t.severity === 'Critical').length),
      delta: 'Active Watch',
      deltaClass: 'text-error',
      icon: 'gpp_maybe',
      iconClass: 'text-error',
    },
    {
      label: 'Monitored Organisations',
      value: String(organisations.length),
      delta: 'Read-only Access',
      deltaClass: 'text-on-surface-variant',
      icon: 'corporate_fare',
      iconClass: 'text-secondary',
    },
    {
      label: 'Containment Rate',
      value: mitigatedRate,
      delta: `${incidents.length} archived incidents`,
      deltaClass: 'text-info',
      icon: 'check_circle',
      iconClass: 'text-info',
    },
  ];

  const records = useMemo(() => {
    const published = threats.slice(0, 2).map((t) => ({
      id: t.id,
      type: 'threat',
      record: t.name,
      severity: t.severity,
      status: t.status,
      updated: t.lastUpdated,
    }));
    const orgAdvisories = organisations.slice(0, 2).map((o) => ({
      id: o.id,
      type: 'organisation',
      record: `${o.name} (${o.domain})`,
      severity: o.riskLevel,
      status: o.status,
      updated: o.location,
    }));
    return [...published, ...orgAdvisories];
  }, [threats, organisations]);

  const trendPoints = useMemo(() => buildIncidentTrendSeries(incidents), [incidents]);

  const quickActions = [
    {
      to: ROUTES.THREAT_PROFILES,
      label: 'Browse Published Threats',
      icon: 'shield_lock',
      primary: false,
    },
    {
      to: ROUTES.INCIDENT_ARCHIVE,
      label: 'View Archived Incidents',
      icon: 'folder_managed',
      primary: false,
    },
    {
      to: ROUTES.ORGANISATIONS,
      label: 'View Monitored Organisations',
      icon: 'corporate_fare',
      primary: false,
    },
  ];

  return (
    <ViewerLayout
      pageTitle="Dashboard"
      activeRole={ACCESS_ROLES.VIEWER}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      {error && <StatusBanner tone="error" message={error} />}
      {loading ? (
        <Loader label="Loading Intelligence Briefing Overview..." />
      ) : (
        <DashboardOverview
          activeRole={ACCESS_ROLES.VIEWER}
          title="Intelligence Briefing Overview"
          subtitle="Read-only intelligence briefing: published threat profiles, monitored organisations, and verified archived incidents."
          kpis={kpis}
          tableTitle="Published Advisories & Monitored Entities"
          records={records}
          trendPoints={trendPoints}
          categoryMix={categoryMix}
          auditSummary={{ lastSyncLabel: 'Read-only Mode' }}
          quickActions={quickActions}
          searchQuery={searchQuery}
        />
      )}
    </ViewerLayout>
  );
}
