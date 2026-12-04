import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PermissionGuard } from '../../../components/access/PermissionGuard';
import { ConfirmDeleteDialog } from '../../../components/common/ConfirmDeleteDialog';
import { DataTable } from '../../../components/common/DataTable';
import { Loader } from '../../../components/common/Loader';
import { MaterialIcon } from '../../../components/common/MaterialIcon';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { StatusBanner } from '../../../components/common/StatusBanner';
import { DashboardShell } from '../../../components/layout/DashboardShell';
import { ROUTES, getOrganisationDetailsRoute } from '../../../config/routes';
import { useAuth } from '../../../context/AuthContext';
import {
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  deleteIncident,
} from '../../../services/incidentService';
import { getOrganisationById } from '../../../services/organisationService';
import { OrganisationNavTabs } from './OrganisationNavTabs';

export function OrganisationIncidents() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { activeRole } = useAuth();

  const [org, setOrg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorNotice, setErrorNotice] = useState('');
  const [filterQuery, setFilterQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [notice, setNotice] = useState('');

  const loadOrg = useCallback(async () => {
    setLoading(true);
    setErrorNotice('');
    try {
      const loaded = await getOrganisationById(id);
      setOrg(loaded);
    } catch (err) {
      setErrorNotice(err?.message || 'Unable to load organisation incidents.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setNotice('');
    loadOrg();
  }, [loadOrg]);

  useEffect(() => {
    document.title = org
      ? `Organisation Incidents — ${org.name}`
      : 'Organisation Incidents — AURORA Threat Database';
  }, [org]);

  const filteredIncidents = useMemo(() => {
    if (!org) return [];
    const q = filterQuery.trim().toLowerCase();
    return (org.associatedIncidents ?? []).filter((item) => {
      if (severityFilter !== 'All' && item.severity !== severityFilter) return false;
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (!q) return true;
      const entityType = (item.entityType ?? '').toLowerCase();
      return (
        item.id.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        entityType.includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [org, filterQuery, severityFilter, statusFilter]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !org) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteIncident(deleteTarget.id);
      const updatedOrg = await getOrganisationById(org.id);
      setOrg(updatedOrg);
      setNotice(`Incident ${deleteTarget.id} deleted and unlinked from ${org.name}.`);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err?.message || 'Unable to delete incident.');
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'id',
      label: 'Incident ID',
      cellClassName: 'font-mono text-mono-sm text-primary tabular-nums whitespace-nowrap',
    },
    {
      key: 'title',
      label: 'Incident Type',
      render: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-body text-body-md font-medium text-on-surface">{row.title}</span>
          <span className="font-body text-label-md text-outline">{row.category}</span>
        </div>
      ),
    },
    {
      key: 'entityType',
      label: 'Entity Type',
      cellClassName: 'font-body text-body-md text-on-surface whitespace-nowrap',
      render: (row) => row.entityType ?? 'Infrastructure',
    },
    {
      key: 'severity',
      label: 'Severity',
      render: (row) => <StatusBadge kind="severity" value={row.severity} />,
    },
    {
      key: 'date',
      label: 'Date',
      cellClassName: 'font-mono text-mono-sm text-on-surface-variant tabular-nums whitespace-nowrap',
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge kind="status" value={row.status} />,
    },
    {
      key: 'investigation',
      label: 'Investigation',
      align: 'right',
      render: (row) => (
        <div
          className="inline-flex items-center justify-end gap-gutter-sm whitespace-nowrap"
          onClick={(e) => e.stopPropagation()}
        >
          <Link
            to={`/incident-archive/${row.id}`}
            className="inline-flex items-center justify-center px-gutter-md py-1.5 rounded-sm bg-surface-container-high border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors duration-state-change"
          >
            Investigate
          </Link>

          <PermissionGuard permission="canDeleteIncident" overrideRole={activeRole}>
            <button
              type="button"
              onClick={() => {
                setDeleteError('');
                setDeleteTarget(row);
              }}
              aria-label={`Delete incident ${row.id}`}
              className="inline-flex items-center justify-center w-8 h-8 rounded-sm bg-surface-container-high border border-outline-variant text-on-surface-variant hover:border-error/40 hover:bg-error-container/40 hover:text-error transition-colors duration-state-change"
            >
              <MaterialIcon name="delete" className="text-[17px]" />
            </button>
          </PermissionGuard>
        </div>
      ),
    },
  ];

  return (
    <DashboardShell
      pageTitle="Incidents"
      breadcrumbs={[
        { label: 'Organisations', to: ROUTES.ORGANISATIONS },
        { label: org?.id ?? id, to: getOrganisationDetailsRoute(id), mono: true },
        { label: 'Incidents' },
      ]}
      activeRole={activeRole}
    >
      <Link
        to={getOrganisationDetailsRoute(id)}
        className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-sm bg-surface-container border border-outline-variant font-label text-label-md text-on-surface-variant hover:text-primary hover:border-primary/40 transition-colors duration-state-change w-fit"
      >
        <MaterialIcon name="arrow_back" className="text-[17px]" />
        <span>{org?.name ?? 'Back to Organisation'}</span>
      </Link>

      {/* Header + Sub-nav tabs */}
      <div className="flex flex-wrap items-start justify-between gap-gutter-lg">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            Organisation Incidents — {org?.name ?? id}
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Security incidents reported and investigated across {org?.id ?? id} environments.
          </p>
        </div>

        <OrganisationNavTabs
          organisationId={id}
          threatCount={org?.threatCount ?? 0}
          incidentCount={org?.incidentCount ?? 0}
          reportLabel="Report"
          compact
        />
      </div>

      {notice && <StatusBanner tone="success" message={notice} />}
      {errorNotice && <StatusBanner tone="error" message={errorNotice} />}

      {/* Filter Bar */}
      <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-lg">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-gutter-md">
          <div className="relative flex-1 flex items-center">
            <MaterialIcon
              name="search"
              className="text-outline text-[18px] absolute left-3 pointer-events-none"
            />
            <input
              type="search"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Search Incident ID or Incident Type..."
              aria-label="Search Incident ID or Incident Type"
              className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-10 pr-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md lg:w-auto">
            <select
              aria-label="Filter by severity"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="appearance-none rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            >
              <option value="All">All Severities</option>
              {INCIDENT_SEVERITIES.map((sev) => (
                <option key={sev} value={sev}>
                  {sev}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="appearance-none rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            >
              <option value="All">All Statuses</option>
              {[...INCIDENT_STATUSES, 'Mitigated'].map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {loading ? (
        <Loader label="Loading Organisation Incidents..." />
      ) : (
        <DataTable
          columns={columns}
          rows={filteredIncidents}
          emptyMessage="No incidents match the active filters."
          onRowClick={(row) => navigate(`/incident-archive/${row.id}`)}
        />
      )}

      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        title="Delete Incident Record"
        entityLabel={deleteTarget ? `${deleteTarget.title} (${deleteTarget.id})` : ''}
        consequence="Deleting this incident removes it from the Incident Archive and unlinks it from this organisation."
        confirmLabel="Delete Incident"
        loading={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
        onClose={() => !deleting && setDeleteTarget(null)}
      />
    </DashboardShell>
  );
}
