import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PermissionGuard } from '../../../components/access/PermissionGuard';
import { Button } from '../../../components/common/Button';
import { ConfirmDeleteDialog } from '../../../components/common/ConfirmDeleteDialog';
import { DataTable } from '../../../components/common/DataTable';
import { Loader } from '../../../components/common/Loader';
import { MaterialIcon } from '../../../components/common/MaterialIcon';
import { ModalDialog } from '../../../components/common/ModalDialog';
import { PaginationFooter } from '../../../components/common/PaginationFooter';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { StatusBanner } from '../../../components/common/StatusBanner';
import { DashboardShell } from '../../../components/layout/DashboardShell';
import { getOrganisationDetailsRoute } from '../../../config/routes';
import { useAuth } from '../../../context/AuthContext';
import { useOrganisations } from '../../../hooks/useOrganisations';
import {
  ORGANISATION_RISK_LEVELS,
  ORGANISATION_STATUSES,
  ORGANISATION_TYPES,
} from '../../../services/organisationService';

const PAGE_SIZE = 5;

const RISK_BADGE_CLASS = {
  Critical: 'bg-error-container/60 border border-error/40 text-error',
  High: 'bg-warning-container/60 border border-warning/40 text-warning',
  Medium: 'bg-warning-container/35 border border-warning/30 text-tertiary',
  Low: 'bg-info-container/60 border border-info/40 text-info',
};

const EMPTY_FORM = {
  name: '',
  domain: '',
  location: '',
  type: ORGANISATION_TYPES[0],
  riskLevel: 'High',
  riskScore: '72',
  status: 'Monitored',
  contactEmail: '',
  summary: '',
};

export function Organisations() {
  const navigate = useNavigate();
  const { activeRole } = useAuth();
  const {
    organisations,
    loading,
    error: loadError,
    metrics,
    addOrganisation,
    removeOrganisation,
  } = useOrganisations();

  const [globalSearch, setGlobalSearch] = useState('');
  const [filterQuery, setFilterQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [riskFilter, setRiskFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [formState, setFormState] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  useEffect(() => {
    document.title = 'Organisations — AURORA Threat Database';
  }, []);

  const filteredOrganisations = useMemo(() => {
    const localQuery = filterQuery.trim().toLowerCase();
    const navbarQuery = globalSearch.trim().toLowerCase();
    const matchesQuery = (org, q) =>
      org.id.toLowerCase().includes(q) ||
      org.name.toLowerCase().includes(q) ||
      org.domain.toLowerCase().includes(q) ||
      org.location.toLowerCase().includes(q) ||
      org.type.toLowerCase().includes(q);

    return organisations.filter((org) => {
      if (typeFilter !== 'All' && org.type !== typeFilter) return false;
      if (riskFilter !== 'All' && org.riskLevel !== riskFilter) return false;
      if (statusFilter !== 'All' && org.status !== statusFilter) return false;
      if (localQuery && !matchesQuery(org, localQuery)) return false;
      if (navbarQuery && !matchesQuery(org, navbarQuery)) return false;
      return true;
    });
  }, [organisations, filterQuery, globalSearch, typeFilter, riskFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredOrganisations.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedOrganisations = filteredOrganisations.slice(startIndex, startIndex + PAGE_SIZE);

  const handleFilterChange = (setter) => (value) => {
    setter(value);
    setCurrentPage(1);
  };

  const handleOpenAddModal = () => {
    setFormState(EMPTY_FORM);
    setFormError('');
    setAddModalOpen(true);
  };

  const handleCreateSubmit = async (event) => {
    event.preventDefault();
    if (!formState.name.trim()) {
      setFormError('Organisation Name is required.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      const created = await addOrganisation(formState);
      setTypeFilter('All');
      setRiskFilter('All');
      setStatusFilter('All');
      setFilterQuery('');
      setGlobalSearch('');
      setCurrentPage(1);
      setAddModalOpen(false);
      setActionNotice(`Organisation ${created.id} (${created.name}) added.`);
    } catch (err) {
      setFormError(err?.message || 'Unable to add organisation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await removeOrganisation(deleteTarget.id);
      setActionNotice(`Organisation ${deleteTarget.id} (${deleteTarget.name}) removed.`);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err?.message || 'Unable to delete organisation.');
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'id',
      label: 'Org ID',
      cellClassName: 'font-mono text-mono-sm text-primary tabular-nums whitespace-nowrap',
    },
    {
      key: 'name',
      label: 'Organisation',
      render: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-body text-body-md font-medium text-on-surface">{row.name}</span>
          <span className="font-mono text-mono-sm text-outline">
            {row.domain} · {row.location}
          </span>
        </div>
      ),
    },
    {
      key: 'type',
      label: 'Type',
      cellClassName: 'font-body text-body-md text-on-surface-variant whitespace-nowrap',
    },
    {
      key: 'riskLevel',
      label: 'Risk Level',
      render: (row) => (
        <span
          className={`inline-flex px-gutter-sm py-0.5 rounded-full font-label text-label-sm tabular-nums whitespace-nowrap ${
            RISK_BADGE_CLASS[row.riskLevel] ?? RISK_BADGE_CLASS.Medium
          }`}
        >
          {row.riskLevel} ({row.riskScore})
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge kind="status" value={row.status} />,
    },
    {
      key: 'counts',
      label: 'Threats / Incidents',
      render: (row) => (
        <span className="font-mono text-mono-sm text-on-surface tabular-nums whitespace-nowrap">
          {row.threatCount} / {row.incidentCount}
        </span>
      ),
    },
    {
      key: 'action',
      label: 'Action',
      align: 'right',
      render: (row) => (
        <div
          className="inline-flex items-center justify-end gap-gutter-sm whitespace-nowrap"
          onClick={(event) => event.stopPropagation()}
        >
          <Link
            to={getOrganisationDetailsRoute(row.id)}
            className="inline-flex items-center justify-center px-gutter-md py-1.5 rounded-sm bg-surface-container-high border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors duration-state-change"
          >
            View Details
          </Link>

          <PermissionGuard permission="canDeleteOrganisation" overrideRole={activeRole}>
            <button
              type="button"
              onClick={() => {
                setDeleteError('');
                setDeleteTarget(row);
              }}
              aria-label={`Delete ${row.name}`}
              title={`Delete ${row.name}`}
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
      pageTitle="Organisations"
      activeRole={activeRole}
      searchQuery={globalSearch}
      onSearchChange={handleFilterChange(setGlobalSearch)}
    >
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-lg">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            Monitored Organisations
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Manage enterprise entities, sector risk classifications, and active threat monitoring
            coverage.
          </p>
        </div>

        <PermissionGuard permission="canCreateOrganisation" overrideRole={activeRole}>
          <Button type="button" variant="primary" icon="domain_add" onClick={handleOpenAddModal}>
            Add Organisation
          </Button>
        </PermissionGuard>
      </div>

      {actionNotice && <StatusBanner tone="success" message={actionNotice} />}
      {loadError && <StatusBanner tone="error" message={loadError} />}

      {/* KPI Summary Row */}
      <section
        aria-label="Organisation KPI summary"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-lg items-stretch"
      >
        <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-sm">
          <span className="font-label text-label-md text-on-surface-variant">
            Total Organisations
          </span>
          <span className="font-headline text-display-lg text-on-surface tabular-nums">
            {metrics.total}
          </span>
          <span className="font-label text-label-md text-success tabular-nums">
            {metrics.activeMonitoredCount} actively monitored
          </span>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-sm">
          <span className="font-label text-label-md text-on-surface-variant">
            Critical Risk Entities
          </span>
          <span className="font-headline text-display-lg text-error tabular-nums">
            {metrics.criticalCount}
          </span>
          <span className="font-label text-label-md text-on-surface-variant">
            Immediate triage required
          </span>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-sm">
          <span className="font-label text-label-md text-on-surface-variant">
            Linked Threat Profiles
          </span>
          <span className="font-headline text-display-lg text-primary tabular-nums">
            {metrics.linkedThreatCount}
          </span>
          <span className="font-label text-label-md text-on-surface-variant tabular-nums">
            Across {metrics.sectorCount} sectors
          </span>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-sm">
          <span className="font-label text-label-md text-on-surface-variant">Mean Risk Score</span>
          <span className="font-headline text-display-lg text-warning tabular-nums">
            {metrics.meanRiskScore}
          </span>
          <span className="font-label text-label-md text-on-surface-variant">Scale 0-100</span>
        </article>
      </section>

      {/* Filter Bar */}
      <section
        aria-label="Organisation filters"
        className="bg-surface-container border border-outline-variant rounded-md p-gutter-lg"
      >
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-gutter-md">
          <div className="relative flex-1 flex items-center">
            <MaterialIcon
              name="search"
              className="text-outline text-[18px] absolute left-3 pointer-events-none"
            />
            <input
              type="search"
              value={filterQuery}
              onChange={(e) => handleFilterChange(setFilterQuery)(e.target.value)}
              placeholder="Search by Organisation ID, Name, or Domain..."
              aria-label="Search by Organisation ID, Name, or Domain"
              className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-10 pr-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors duration-state-change"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md lg:w-auto">
            <select
              aria-label="Filter by organisation type"
              value={typeFilter}
              onChange={(e) => handleFilterChange(setTypeFilter)(e.target.value)}
              className="appearance-none rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors duration-state-change"
            >
              <option value="All">All Types</option>
              {ORGANISATION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by risk level"
              value={riskFilter}
              onChange={(e) => handleFilterChange(setRiskFilter)(e.target.value)}
              className="appearance-none rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors duration-state-change"
            >
              <option value="All">All Risk Levels</option>
              {ORGANISATION_RISK_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => handleFilterChange(setStatusFilter)(e.target.value)}
              className="appearance-none rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors duration-state-change"
            >
              <option value="All">All Statuses</option>
              {ORGANISATION_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {loading ? (
        <Loader label="Loading Monitored Organisations..." />
      ) : (
        /* Organisations Table */
        <DataTable
          columns={columns}
          rows={paginatedOrganisations}
          emptyMessage="No monitored organisations match the active filters."
          onRowClick={(row) => navigate(getOrganisationDetailsRoute(row.id))}
          footer={
            <PaginationFooter
              currentPage={safePage}
              totalPages={totalPages}
              totalItems={filteredOrganisations.length}
              pageSize={PAGE_SIZE}
              itemCountOnPage={paginatedOrganisations.length}
              noun="organisations"
              onPageChange={setCurrentPage}
            />
          }
        />
      )}

      {/* Add Organisation Modal */}
      <ModalDialog
        open={addModalOpen}
        titleId="add-organisation-modal-title"
        title="Add Monitored Organisation"
        subtitle="Onboard an enterprise entity for threat correlation and risk monitoring."
        onClose={() => !submitting && setAddModalOpen(false)}
      >
        <form onSubmit={handleCreateSubmit} className="flex flex-col gap-gutter-lg">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">
                Organisation Name
              </span>
              <input
                type="text"
                required
                autoFocus
                value={formState.name}
                onChange={(e) => setFormState((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="e.g., Orion Clearing House"
                className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">
                Primary Domain
              </span>
              <input
                type="text"
                value={formState.domain}
                onChange={(e) => setFormState((prev) => ({ ...prev, domain: e.target.value }))}
                placeholder="e.g., orion-clearing.org"
                className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-mono text-mono-sm text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">Sector Type</span>
              <select
                value={formState.type}
                onChange={(e) => setFormState((prev) => ({ ...prev, type: e.target.value }))}
                className="appearance-none w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              >
                {ORGANISATION_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">Location</span>
              <input
                type="text"
                value={formState.location}
                onChange={(e) => setFormState((prev) => ({ ...prev, location: e.target.value }))}
                placeholder="e.g., Frankfurt, DE"
                className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">Risk Level</span>
              <select
                value={formState.riskLevel}
                onChange={(e) => setFormState((prev) => ({ ...prev, riskLevel: e.target.value }))}
                className="appearance-none w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              >
                {ORGANISATION_RISK_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">
                Risk Score (0-100)
              </span>
              <input
                type="number"
                min={0}
                max={100}
                value={formState.riskScore}
                onChange={(e) => setFormState((prev) => ({ ...prev, riskScore: e.target.value }))}
                className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-mono text-mono-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">Status</span>
              <select
                value={formState.status}
                onChange={(e) => setFormState((prev) => ({ ...prev, status: e.target.value }))}
                className="appearance-none w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              >
                {ORGANISATION_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant">
              Security Contact Email
            </span>
            <input
              type="email"
              value={formState.contactEmail}
              onChange={(e) => setFormState((prev) => ({ ...prev, contactEmail: e.target.value }))}
              placeholder="soc@organisation.org"
              className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant">
              Monitoring Scope Summary
            </span>
            <textarea
              rows={3}
              value={formState.summary}
              onChange={(e) => setFormState((prev) => ({ ...prev, summary: e.target.value }))}
              placeholder="Summarize sector exposure, critical assets, and monitoring posture..."
              className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>

          {formError && <StatusBanner tone="error" message={formError} />}

          <div className="flex items-center justify-end gap-gutter-md pt-gutter-sm border-t border-outline-variant">
            <Button
              type="button"
              variant="secondary"
              disabled={submitting}
              onClick={() => setAddModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" icon="domain_add" disabled={submitting}>
              {submitting ? 'Saving...' : 'Save Organisation'}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        title="Delete Monitored Organisation"
        entityLabel={deleteTarget ? `${deleteTarget.name} (${deleteTarget.id})` : ''}
        consequence="Deleting this organisation will remove its monitoring profile and unlink associated threat and incident relationships."
        confirmLabel="Delete Organisation"
        loading={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
        onClose={() => {
          if (!deleting) {
            setDeleteError('');
            setDeleteTarget(null);
          }
        }}
      />
    </DashboardShell>
  );
}
