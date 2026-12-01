import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PermissionGuard } from '../../components/access/PermissionGuard';
import { Button } from '../../components/common/Button';
import { DataTable } from '../../components/common/DataTable';
import { MaterialIcon } from '../../components/common/MaterialIcon';
import { ModalDialog } from '../../components/common/ModalDialog';
import { PaginationFooter } from '../../components/common/PaginationFooter';
import { StatusBadge } from '../../components/common/StatusBadge';
import { StatusBanner } from '../../components/common/StatusBanner';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { ACCESS_ROLES } from '../../config/permissions';
import { useAuth } from '../../context/AuthContext';
import {
  INCIDENT_CLASSIFICATIONS,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  createIncident,
  getIncidents,
} from '../../services/incidentService';

const PAGE_SIZE = 4;

const EMPTY_FORM = {
  title: '',
  classification: INCIDENT_CLASSIFICATIONS[0],
  severity: 'High',
  status: 'Investigating',
  location: '',
  summary: '',
};

export function IncidentArchive() {
  const navigate = useNavigate();
  const { activeRole } = useAuth();

  const [incidents, setIncidents] = useState(() => getIncidents());
  const [globalSearch, setGlobalSearch] = useState('');
  const [filterQuery, setFilterQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [formState, setFormState] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    document.title = 'Incident Archive — AURORA Threat Database';
  }, []);

  const filteredIncidents = useMemo(() => {
    const localQuery = filterQuery.trim().toLowerCase();
    const navbarQuery = globalSearch.trim().toLowerCase();
    const matchesQuery = (item, q) =>
      item.id.toLowerCase().includes(q) ||
      item.title.toLowerCase().includes(q) ||
      item.classification.toLowerCase().includes(q) ||
      item.location.toLowerCase().includes(q);

    return incidents.filter((item) => {
      if (severityFilter !== 'All' && item.severity !== severityFilter) return false;
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (localQuery && !matchesQuery(item, localQuery)) return false;
      if (navbarQuery && !matchesQuery(item, navbarQuery)) return false;
      return true;
    });
  }, [incidents, filterQuery, globalSearch, severityFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredIncidents.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedIncidents = filteredIncidents.slice(startIndex, startIndex + PAGE_SIZE);

  const handleFilterChange = (setter) => (value) => {
    setter(value);
    setCurrentPage(1);
  };

  const handleOpenModal = () => {
    setFormState(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const handleCreateSubmit = (event) => {
    event.preventDefault();
    if (!formState.title.trim()) {
      setFormError('Incident Title is required.');
      return;
    }

    const { incidents: updatedList } = createIncident(formState);
    setIncidents(updatedList);
    setSeverityFilter('All');
    setStatusFilter('All');
    setFilterQuery('');
    setGlobalSearch('');
    setCurrentPage(1);
    setModalOpen(false);
  };

  const columns = [
    {
      key: 'id',
      label: 'Incident ID',
      cellClassName: 'font-mono text-mono-sm text-primary tabular-nums whitespace-nowrap',
    },
    {
      key: 'title',
      label: 'Incident Title',
      cellClassName: 'font-body text-body-md font-medium text-on-surface',
    },
    {
      key: 'classification',
      label: 'Classification',
      cellClassName: 'font-body text-body-md text-on-surface-variant',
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
      key: 'date',
      label: 'Date',
      cellClassName: 'font-mono text-mono-sm text-on-surface-variant tabular-nums whitespace-nowrap',
    },
    {
      key: 'location',
      label: 'Location',
      cellClassName: 'font-body text-body-md text-on-surface-variant whitespace-nowrap',
    },
    {
      key: 'action',
      label: 'Action',
      align: 'right',
      render: (row) => (
        <Link
          to={`/incident-archive/${row.id}`}
          onClick={(event) => event.stopPropagation()}
          className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
        >
          View Details
        </Link>
      ),
    },
  ];

  return (
    <DashboardShell
      pageTitle="Incident Archive"
      activeRole={activeRole}
      searchQuery={globalSearch}
      onSearchChange={handleFilterChange(setGlobalSearch)}
    >
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-lg">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">Incident Archive</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Historical and active security incidents with geographic attribution and containment
            status.
          </p>
        </div>

        <PermissionGuard permission="canLogIncident" overrideRole={activeRole}>
          <Button type="button" variant="primary" icon="note_add" onClick={handleOpenModal}>
            Log New Incident
          </Button>
        </PermissionGuard>
      </div>

      {/* Search & Filter Bar */}
      <section
        aria-label="Incident archive filters"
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
              placeholder="Search Incident ID, title, or location..."
              aria-label="Search Incident ID, title, or location"
              className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-10 pr-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors duration-state-change"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md lg:w-auto">
            <select
              aria-label="Filter by severity"
              value={severityFilter}
              onChange={(e) => handleFilterChange(setSeverityFilter)(e.target.value)}
              className="appearance-none rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors duration-state-change"
            >
              <option value="All">All Severities</option>
              {INCIDENT_SEVERITIES.map((severity) => (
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
              {INCIDENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Incident Archive Table with Pagination */}
      <DataTable
        columns={columns}
        rows={paginatedIncidents}
        emptyMessage="No archived incidents match the active filters."
        onRowClick={(row) => navigate(`/incident-archive/${row.id}`)}
        footer={
          <PaginationFooter
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={filteredIncidents.length}
            pageSize={PAGE_SIZE}
            itemCountOnPage={paginatedIncidents.length}
            noun="archived incidents"
            onPageChange={setCurrentPage}
          />
        }
      />

      {/* Log New Incident Modal */}
      <ModalDialog
        open={modalOpen}
        titleId="log-incident-modal-title"
        title="Log New Incident"
        subtitle="Record an active or historical security incident in AURORA."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleCreateSubmit} className="flex flex-col gap-gutter-lg">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant">Incident Title</span>
            <input
              type="text"
              required
              autoFocus
              value={formState.title}
              onChange={(e) => setFormState((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="e.g., US-East IAM Federation Token Anomaly"
              className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">
                Classification
              </span>
              <select
                value={formState.classification}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, classification: e.target.value }))
                }
                className="appearance-none w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              >
                {INCIDENT_CLASSIFICATIONS.map((classification) => (
                  <option key={classification} value={classification}>
                    {classification}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">Severity</span>
              <select
                value={formState.severity}
                onChange={(e) => setFormState((prev) => ({ ...prev, severity: e.target.value }))}
                className="appearance-none w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              >
                {INCIDENT_SEVERITIES.map((severity) => (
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
                {INCIDENT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant">
              Containment &amp; Telemetry Summary
            </span>
            <textarea
              rows={3}
              value={formState.summary}
              onChange={(e) => setFormState((prev) => ({ ...prev, summary: e.target.value }))}
              placeholder="Summarize impact scope, affected assets, and initial containment actions..."
              className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>

          {formError && <StatusBanner tone="error" message={formError} />}

          <div className="flex items-center justify-end gap-gutter-md pt-gutter-sm border-t border-outline-variant">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" icon="note_add">
              Save Incident Record
            </Button>
          </div>
        </form>
      </ModalDialog>
    </DashboardShell>
  );
}
