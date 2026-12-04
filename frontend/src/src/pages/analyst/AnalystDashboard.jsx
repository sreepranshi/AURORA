import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader } from '../../components/common/Loader';
import { StatusBanner } from '../../components/common/StatusBanner';
import { AnalystLayout } from '../../components/layout/AnalystLayout';
import { ACCESS_ROLES } from '../../config/permissions';
import { ROUTES } from '../../config/routes';
import { getAuditSummary } from '../../services/activityLogService';
import { buildIncidentTrendSeries, getIncidents } from '../../services/incidentService';
import { getOrganisations } from '../../services/organisationService';
import { supabase } from '../../services/supabaseClient';
import { getThreatCategoryMix, getThreatProfiles } from '../../services/threatService';
import { DashboardOverview } from '../shared/DashboardOverview';

export function AnalystDashboard() {
  const [searchQuery, setSearchQuery] = useState('');
  const [threats, setThreats] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [organisations, setOrganisations] = useState([]);
  const [categoryMix, setCategoryMix] = useState([]);
  const [auditSummary, setAuditSummary] = useState({ lastSyncLabel: 'Live DB Sync', events24h: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setError('');
    try {
      const [tList, iList, oList, mix, audit] = await Promise.all([
        getThreatProfiles(),
        getIncidents(),
        getOrganisations(),
        getThreatCategoryMix(),
        getAuditSummary(),
      ]);
      setThreats(tList);
      setIncidents(iList);
      setOrganisations(oList);
      setCategoryMix(mix);
      setAuditSummary(audit);
    } catch (err) {
      setError(err?.message || 'Failed to load Analyst operations overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Analyst Dashboard — AURORA Threat Database';
    loadDashboard();

    if (!supabase) return undefined;
    const channel = supabase
      .channel('aurora-analyst-dashboard')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'threats' }, loadDashboard)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'incidents' }, loadDashboard)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadDashboard]);

  const kpis = [
    {
      label: 'Active Threat Profiles',
      value: String(threats.filter((t) => t.status !== 'Mitigated').length),
      delta: `${threats.length} Total Cataloged`,
      deltaClass: 'text-primary',
      icon: 'shield_lock',
      iconClass: 'text-primary',
    },
    {
      label: 'Open Investigations',
      value: String(incidents.filter((i) => i.status === 'Investigating').length),
      delta: `${incidents.filter((i) => i.severity === 'Critical').length} Critical`,
      deltaClass: 'text-warning',
      icon: 'troubleshoot',
      iconClass: 'text-warning',
    },
    {
      label: 'Organisations Under Watch',
      value: String(organisations.filter((o) => o.status !== 'Archived').length),
      delta: `${organisations.filter((o) => o.riskLevel === 'Critical').length} High Exposure`,
      deltaClass: 'text-error',
      icon: 'corporate_fare',
      iconClass: 'text-secondary',
    },
    {
      label: 'Mitigated & Contained',
      value: String(incidents.filter((i) => i.status !== 'Investigating').length),
      delta: `${incidents.length} Total Logged`,
      deltaClass: 'text-success',
      icon: 'fact_check',
      iconClass: 'text-info',
    },
  ];

  const records = useMemo(() => {
    const activeThreats = threats
      .filter((t) => t.status !== 'Mitigated')
      .slice(0, 2)
      .map((t) => ({
        id: t.id,
        type: 'threat',
        record: t.name,
        severity: t.severity,
        status: t.status,
        updated: t.lastUpdated,
      }));
    const openIncidents = incidents
      .filter((i) => i.status !== 'Resolved')
      .slice(0, 2)
      .map((i) => ({
        id: i.id,
        type: 'incident',
        record: i.title,
        severity: i.severity,
        status: i.status,
        updated: i.date,
      }));
    return [...activeThreats, ...openIncidents];
  }, [threats, incidents]);

  const trendPoints = useMemo(() => buildIncidentTrendSeries(incidents), [incidents]);

  const quickActions = [
    {
      to: ROUTES.THREAT_PROFILES,
      label: 'Draft Threat Profile',
      icon: 'add_moderator',
      primary: true,
    },
    {
      to: ROUTES.INCIDENT_ARCHIVE,
      label: 'Submit Incident Finding',
      icon: 'note_add',
      primary: false,
    },
    {
      to: ROUTES.ORGANISATIONS,
      label: 'Inspect Organisations',
      icon: 'corporate_fare',
      primary: false,
    },
    {
      to: ROUTES.ANALYTICS,
      label: 'Open Analytical Views',
      icon: 'monitoring',
      primary: false,
    },
  ];

  return (
    <AnalystLayout
      pageTitle="Dashboard"
      activeRole={ACCESS_ROLES.ANALYST}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      {error && <StatusBanner tone="error" message={error} />}
      {loading ? (
        <Loader label="Loading Analyst Operations Overview..." />
      ) : (
        <DashboardOverview
          activeRole={ACCESS_ROLES.ANALYST}
          title="Analyst Operations Overview"
          subtitle="Threat intelligence triage, classification summaries, and active incident correlation."
          kpis={kpis}
          tableTitle="Active Triage & Investigation Queue"
          records={records}
          trendPoints={trendPoints}
          categoryMix={categoryMix}
          auditSummary={auditSummary}
          quickActions={quickActions}
          searchQuery={searchQuery}
        />
      )}
    </AnalystLayout>
  );
}
