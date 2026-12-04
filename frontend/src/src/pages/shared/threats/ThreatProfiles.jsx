import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { getOrganisations } from '../../../services/organisationService';
import { supabase } from '../../../services/supabaseClient';
import {
  THREAT_CATEGORIES,
  THREAT_ENTITY_TYPES,
  THREAT_SEVERITIES,
  THREAT_STATUSES,
  createThreatProfile,
  deleteThreatProfile,
  getThreatProfiles,
} from '../../../services/threatService';

const PAGE_SIZE = 5;

const EMPTY_FORM = {
  name: '',
  entityType: THREAT_ENTITY_TYPES[0],
  category: THREAT_CATEGORIES[0],
  subLabel: '',
  severity: 'High',
  status: 'Active',
  organisationId: '',
  vector: '',
  summary: '',
};

export function ThreatProfiles() {
  const navigate = useNavigate();
  const { session, activeRole } = useAuth();

  const [profiles, setProfiles] = useState([]);
  const [organisations, setOrganisations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [globalSearch, setGlobalSearch] = useState('');
  const [filterQuery, setFilterQuery] = useState('');
  const [entityTypeFilter, setEntityTypeFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [organisationFilter, setOrganisationFilter] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [formState, setFormState] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  const loadData = useCallback(async () => {
    setLoadError('');
    try {
      const [threatList, orgList] = await Promise.all([getThreatProfiles(), getOrganisations()]);
      setProfiles(threatList);
      setOrganisations(orgList);
    } catch (err) {
      setLoadError(err?.message || 'Unable to load threat profiles.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Threat Profiles — AURORA Threat Database';
    loadData();

    if (!supabase) return undefined;
    const channel = supabase
      .channel('aurora-threats-list')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'threats' }, loadData)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadData]);

  const filteredProfiles = useMemo(() => {
    const localQuery = filterQuery.trim().toLowerCase();
    const navbarQuery = globalSearch.trim().toLowerCase();
    const matchesQuery = (item, q) =>
      item.id.toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q) ||
      (item.entityType ?? '').toLowerCase().includes(q) ||
      item.classification.toLowerCase().includes(q);

    return profiles.filter((item) => {
      if (entityTypeFilter !== 'All' && item.entityType !== entityTypeFilter) return false;
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (severityFilter !== 'All' && item.severity !== severityFilter) return false;
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (organisationFilter !== 'All') {
        const linkedOrgs = item.linkedOrganisations ?? [];
        if (!linkedOrgs.some((org) => org.id === organisationFilter)) return false;
      }
      if (localQuery && !matchesQuery(item, localQuery)) return false;
      if (navbarQuery && !matchesQuery(item, navbarQuery)) return false;
      return true;
    });
  }, [
    profiles,
    filterQuery,
    globalSearch,
    entityTypeFilter,
    categoryFilter,
    severityFilter,
    statusFilter,
    organisationFilter,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredProfiles.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedProfiles = filteredProfiles.slice(startIndex, startIndex + PAGE_SIZE);

  const handleFilterChange = (setter) => (value) => {
    setter(value);
    setCurrentPage(1);
  };

  const handleOpenModal = () => {
    setFormState(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const handleCreateSubmit = async (event) => {
    event.preventDefault();
    if (!formState.name.trim()) {
      setFormError('Threat Name is required.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      const leadAnalyst = session ? `${session.displayName} (${session.userId})` : undefined;
      const { newProfile, profiles: updatedList } = await createThreatProfile({
        ...formState,
        leadAnalyst,
      });
      setProfiles(updatedList);
      setOrganisations(await getOrganisations());
      setEntityTypeFilter('All');
      setCategoryFilter('All');
      setSeverityFilter('All');
      setStatusFilter('All');
      setOrganisationFilter('All');
      setFilterQuery('');
      setGlobalSearch('');
      setCurrentPage(1);
      setModalOpen(false);
      setActionNotice(`Threat profile ${newProfile.id} (${newProfile.name}) created.`);
    } catch (err) {
      setFormError(err?.message || 'Unable to create threat profile.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const updated = await deleteThreatProfile(deleteTarget.id);
      setProfiles(updated);
      setOrganisations(await getOrganisations());
      setActionNotice(`Threat profile ${deleteTarget.id} (${deleteTarget.name}) deleted.`);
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
      key: 'classification',
      label: 'Classification',
      cellClassName: 'font-body text-body-md text-on-surface-variant whitespace-nowrap',
    },
    {
      key: 'organisation',
      label: 'Organisation',
      render: (row) => {
        const linked = row.linkedOrganisations ?? [];
        if (linked.length === 0) {
          return <span className="font-mono text-mono-sm text-outline">Unassigned</span>;
        }
        const primary = linked[0];
        return (
          <div className="flex items-center gap-gutter-xs whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
            <Link
              to={getOrganisationDetailsRoute(primary.id)}
              className="font-label text-label-md text-secondary hover:text-primary hover:underline truncate max-w-[165px]"
              title={linked.map((o) => o.name).join(', ')}
            >
              {primary.name}
            </Link>
            {linked.length > 1 && (
              <span className="font-mono text-mono-sm text-outline">+{linked.length - 1}</span>
            )}
          </div>
        );
      },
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
      key: 'lastUpdated',
      label: 'Last Updated',
      cellClassName: 'font-mono text-mono-sm text-on-surface-variant tabular-nums whitespace-nowrap',
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => (
        <div
          className="inline-flex items-center justify-end gap-gutter-sm whitespace-nowrap"
          onClick={(event) => event.stopPropagation()}
        >
          <Link
            to={`/threat-profiles/${row.id}`}
            className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
          >
            View Details
          </Link>

          <PermissionGuard permission="canDeleteThreat" overrideRole={activeRole}>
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
      pageTitle="Threat Profiles"
      activeRole={activeRole}
      searchQuery={globalSearch}
      onSearchChange={handleFilterChange(setGlobalSearch)}
    >
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-lg">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            Threat Profiles Database
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Centralized catalog of adversary vectors, malware families, and defensive assessments.
          </p>
        </div>

        <PermissionGuard permission="canCreateThreat" overrideRole={activeRole}>
          <Button type="button" variant="primary" icon="add_moderator" onClick={handleOpenModal}>
            Create Threat Profile
          </Button>
        </PermissionGuard>
      </div>

      {actionNotice && <StatusBanner tone="success" message={actionNotice} />}
      {loadError && <StatusBanner tone="error" message={loadError} />}

      {/* Search & Filter Bar */}
      <section
        aria-label="Threat profile filters"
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
              placeholder="Filter by Threat ID, name, or classification..."
              aria-label="Filter by Threat ID, name, or classification"
              className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-10 pr-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors duration-state-change"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-gutter-md lg:w-auto">
            <select
              aria-label="Filter by entity type"
              value={entityTypeFilter}
              onChange={(e) => handleFilterChange(setEntityTypeFilter)(e.target.value)}
              className="appearance-none rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors duration-state-change"
            >
              <option value="All">All Entity Types</option>
              {THREAT_ENTITY_TYPES.map((entityType) => (
                <option key={entityType} value={entityType}>
                  {entityType}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => handleFilterChange(setCategoryFilter)(e.target.value)}
              className="appearance-none rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors duration-state-change"
            >
              <option value="All">All Categories</option>
              {THREAT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by severity"
              value={severityFilter}
              onChange={(e) => handleFilterChange(setSeverityFilter)(e.target.value)}
              className="appearance-none rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors duration-state-change"
            >
              <option value="All">All Severities</option>
              {THREAT_SEVERITIES.map((severity) => (
                <option key={severity} value={severity}>
                  {severity}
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
              {[...THREAT_STATUSES, 'Investigating'].map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by organisation"
              value={organisationFilter}
              onChange={(e) => handleFilterChange(setOrganisationFilter)(e.target.value)}
              className="appearance-none rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors duration-state-change"
            >
              <option value="All">All Organisations</option>
              {organisations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {loading ? (
        <Loader label="Loading Threat Profiles..." />
      ) : (
        /* Threat Profiles Table with Pagination */
        <DataTable
          columns={columns}
          rows={paginatedProfiles}
          emptyMessage="No threat profiles match the active filters."
          onRowClick={(row) => navigate(`/threat-profiles/${row.id}`)}
          footer={
            <PaginationFooter
              currentPage={safePage}
              totalPages={totalPages}
              totalItems={filteredProfiles.length}
              pageSize={PAGE_SIZE}
              itemCountOnPage={paginatedProfiles.length}
              noun="profiles"
              onPageChange={setCurrentPage}
            />
          }
        />
      )}

      {/* Create Threat Profile Modal */}
      <ModalDialog
        open={modalOpen}
        titleId="create-threat-modal-title"
        title="Create Threat Profile"
        subtitle="Register a new adversary vector or malware family in AURORA."
        onClose={() => !submitting && setModalOpen(false)}
      >
        <form onSubmit={handleCreateSubmit} className="flex flex-col gap-gutter-lg">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant">Threat Name</span>
            <input
              type="text"
              required
              autoFocus
              value={formState.name}
              onChange={(e) => setFormState((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="e.g., Nightshade Token Broker"
              className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">Entity Type</span>
              <select
                value={formState.entityType}
                onChange={(e) => setFormState((prev) => ({ ...prev, entityType: e.target.value }))}
                className="appearance-none w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              >
                {THREAT_ENTITY_TYPES.map((entityType) => (
                  <option key={entityType} value={entityType}>
                    {entityType}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">Category</span>
              <select
                value={formState.category}
                onChange={(e) => setFormState((prev) => ({ ...prev, category: e.target.value }))}
                className="appearance-none w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              >
                {THREAT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">
                Sub-Classification Tag
              </span>
              <input
                type="text"
                value={formState.subLabel}
                onChange={(e) => setFormState((prev) => ({ ...prev, subLabel: e.target.value }))}
                placeholder="e.g., APT-44, Loader, Identity"
                className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">Severity</span>
              <select
                value={formState.severity}
                onChange={(e) => setFormState((prev) => ({ ...prev, severity: e.target.value }))}
                className="appearance-none w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              >
                {THREAT_SEVERITIES.map((severity) => (
                  <option key={severity} value={severity}>
                    {severity}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">Status</span>
              <select
                value={formState.status}
                onChange={(e) => setFormState((prev) => ({ ...prev, status: e.target.value }))}
                className="appearance-none w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              >
                {THREAT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant">
              Associated Organisation
            </span>
            <select
              value={formState.organisationId}
              onChange={(e) =>
                setFormState((prev) => ({ ...prev, organisationId: e.target.value }))
              }
              className="appearance-none w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            >
              <option value="">None (Unassigned)</option>
              {organisations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.id} — {org.name}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant">Primary Vector</span>
            <input
              type="text"
              value={formState.vector}
              onChange={(e) => setFormState((prev) => ({ ...prev, vector: e.target.value }))}
              placeholder="e.g., OAuth token interception via reverse proxy"
              className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant">
              Defensive Assessment Summary
            </span>
            <textarea
              rows={3}
              value={formState.summary}
              onChange={(e) => setFormState((prev) => ({ ...prev, summary: e.target.value }))}
              placeholder="Summarize observed behaviors, impacted surfaces, and recommended mitigations..."
              className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>

          {formError && <StatusBanner tone="error" message={formError} />}

          <div className="flex items-center justify-end gap-gutter-md pt-gutter-sm border-t border-outline-variant">
            <Button
              type="button"
              variant="secondary"
              disabled={submitting}
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" icon="add_moderator" disabled={submitting}>
              {submitting ? 'Saving...' : 'Save Threat Profile'}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        title="Delete Threat Profile"
        entityLabel={deleteTarget ? `${deleteTarget.name} (${deleteTarget.id})` : ''}
        consequence="Deleting this threat profile permanently removes it from the AURORA catalog and any correlated views."
        confirmLabel="Delete Threat"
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
