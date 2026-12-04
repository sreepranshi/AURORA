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
import { getOrganisationById } from '../../../services/organisationService';
import {
  THREAT_SEVERITIES,
  THREAT_STATUSES,
  deleteThreatProfile,
} from '../../../services/threatService';
import { OrganisationNavTabs } from './OrganisationNavTabs';

export function OrganisationThreats() {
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
      setErrorNotice(err?.message || 'Unable to load associated threats.');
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
      ? `Associated Threats — ${org.name}`
      : 'Associated Threats — AURORA Threat Database';
  }, [org]);

  const filteredThreats = useMemo(() => {
    if (!org) return [];
    const q = filterQuery.trim().toLowerCase();
    return (org.associatedThreats ?? []).filter((item) => {
      if (severityFilter !== 'All' && item.severity !== severityFilter) return false;
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (!q) return true;
      const entityType = (item.entityType ?? '').toLowerCase();
      return (
        item.id.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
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
      await deleteThreatProfile(deleteTarget.id);
      const updatedOrg = await getOrganisationById(org.id);
      setOrg(updatedOrg);
      setNotice(`Threat ${deleteTarget.id} deleted and unlinked from ${org.name}.`);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err?.message || 'Unable to delete threat profile.');
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'id',
      label: 'Threat ID',
      cellClassName: 'font-mono text-mono-sm text-primary tabular-nums whitespace-nowrap',
    },
    {
      key: 'name',
      label: 'Threat Name',
      cellClassName: 'font-body text-body-md font-medium text-on-surface',
    },
    {
      key: 'entityType',
      label: 'Entity Type',
      cellClassName: 'font-body text-body-md text-on-surface whitespace-nowrap',
      render: (row) => row.entityType ?? 'Malware',
    },
    {
      key: 'category',
      label: 'Category',
      cellClassName: 'font-body text-body-md text-on-surface-variant whitespace-nowrap',
    },
    {
      key: 'severity',
      label: 'Severity',
      render: (row) => <StatusBadge kind="severity" value={row.severity} />,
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
            to={`/threat-profiles/${row.id}`}
            className="inline-flex items-center justify-center px-gutter-md py-1.5 rounded-sm bg-surface-container-high border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors duration-state-change"
          >
            Investigate
          </Link>

          <PermissionGuard permission="canDeleteThreat" overrideRole={activeRole}>
            <button
              type="button"
              onClick={() => {
                setDeleteError('');
                setDeleteTarget(row);
              }}
              aria-label={`Delete threat ${row.id}`}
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
      pageTitle="Threats"
      breadcrumbs={[
        { label: 'Organisations', to: ROUTES.ORGANISATIONS },
        { label: org?.id ?? id, to: getOrganisationDetailsRoute(id), mono: true },
        { label: 'Threats' },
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
            Associated Threats — {org?.name ?? id}
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Tracked threat profiles affecting {org?.id ?? id} infrastructure, identity, and supply
            chain assets.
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
              placeholder="Filter threats by ID or name..."
              aria-label="Filter threats by ID or name"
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
              {THREAT_SEVERITIES.map((sev) => (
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
              {[...THREAT_STATUSES, 'Investigating'].map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {loading ? (
        <Loader label="Loading Associated Threats..." />
      ) : (
        <DataTable
          columns={columns}
          rows={filteredThreats}
          emptyMessage="No associated threat profiles match the active filters."
          onRowClick={(row) => navigate(`/threat-profiles/${row.id}`)}
        />
      )}

      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        title="Delete Associated Threat"
        entityLabel={deleteTarget ? `${deleteTarget.name} (${deleteTarget.id})` : ''}
        consequence="Deleting this threat profile removes it from the Threat Profiles catalog and unlinks it from this organisation."
        confirmLabel="Delete Threat"
        loading={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
        onClose={() => !deleting && setDeleteTarget(null)}
      />
    </DashboardShell>
  );
}
