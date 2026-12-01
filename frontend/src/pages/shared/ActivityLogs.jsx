import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DataTable } from '../../components/common/DataTable';
import { MaterialIcon } from '../../components/common/MaterialIcon';
import { PaginationFooter } from '../../components/common/PaginationFooter';
import { StatusBadge } from '../../components/common/StatusBadge';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { ACCESS_ROLES } from '../../config/permissions';
import { useAuth } from '../../context/AuthContext';
import { ACTIVITY_TYPES, getActivityLogs } from '../../services/activityLogService';

const PAGE_SIZE = 4;

export function ActivityLogs() {
  const { activeRole } = useAuth();

  const [logs] = useState(() => getActivityLogs());
  const [globalSearch, setGlobalSearch] = useState('');
  const [filterQuery, setFilterQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    document.title = 'Activity Logs — AURORA Threat Database';
  }, []);

  const filteredLogs = useMemo(() => {
    const localQuery = filterQuery.trim().toLowerCase();
    const navbarQuery = globalSearch.trim().toLowerCase();
    const matchesQuery = (item, q) =>
      item.userName.toLowerCase().includes(q) ||
      item.userId.toLowerCase().includes(q) ||
      item.action.toLowerCase().includes(q) ||
      item.recordRef.toLowerCase().includes(q);

    return logs.filter((item) => {
      if (typeFilter !== 'All' && item.activityType !== typeFilter) return false;
      if (localQuery && !matchesQuery(item, localQuery)) return false;
      if (navbarQuery && !matchesQuery(item, navbarQuery)) return false;
      return true;
    });
  }, [logs, filterQuery, globalSearch, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedLogs = filteredLogs.slice(startIndex, startIndex + PAGE_SIZE);

  const handleFilterChange = (setter) => (value) => {
    setter(value);
    setCurrentPage(1);
  };

  const columns = [
    {
      key: 'userName',
      label: 'User',
      render: (row) => (
        <div className="flex flex-wrap items-baseline gap-gutter-xs">
          <span className="font-body text-body-md font-medium text-on-surface">
            {row.userName}
          </span>
          <span className="font-mono text-mono-sm text-outline">({row.userId})</span>
        </div>
      ),
    },
    {
      key: 'action',
      label: 'Action Performed',
      cellClassName: 'font-body text-body-md text-on-surface-variant',
    },
    {
      key: 'recordRef',
      label: 'Record Reference',
      render: (row) => {
        const canFollowRoute =
          row.recordRoute &&
          (row.recordRoute !== '/admin/users' || activeRole === ACCESS_ROLES.ADMIN);

        return canFollowRoute ? (
          <Link
            to={row.recordRoute}
            className="font-mono text-mono-sm text-primary hover:underline tabular-nums whitespace-nowrap"
          >
            {row.recordRef}
          </Link>
        ) : (
          <span className="font-mono text-mono-sm text-outline tabular-nums whitespace-nowrap">
            {row.recordRef}
          </span>
        );
      },
    },
    {
      key: 'activityType',
      label: 'Activity Type',
      render: (row) => (
        <StatusBadge kind="status" value={row.activityType} tone={row.tone} />
      ),
    },
    {
      key: 'timestamp',
      label: 'Timestamp (UTC)',
      align: 'right',
      cellClassName:
        'font-mono text-mono-sm text-on-surface-variant tabular-nums whitespace-nowrap',
    },
  ];

  return (
    <DashboardShell
      pageTitle="Activity Logs"
      activeRole={activeRole}
      searchQuery={globalSearch}
      onSearchChange={handleFilterChange(setGlobalSearch)}
    >
      {/* Page Header */}
      <div>
        <h1 className="font-headline text-headline-lg text-on-surface">System Activity Logs</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Immutable audit trail of record mutations, user access events, and exports.
        </p>
      </div>

      {/* Filter Bar */}
      <section
        aria-label="Activity log filters"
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
              placeholder="Search username, action, or record ID..."
              aria-label="Search username, action, or record ID"
              className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-10 pr-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors duration-state-change"
            />
          </div>

          <select
            aria-label="Filter by activity type"
            value={typeFilter}
            onChange={(e) => handleFilterChange(setTypeFilter)(e.target.value)}
            className="appearance-none rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors duration-state-change"
          >
            <option value="All">All Activity Types</option>
            {ACTIVITY_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Audit Log Table */}
      <DataTable
        columns={columns}
        rows={paginatedLogs}
        emptyMessage="No activity events match the active filters."
        footer={
          <PaginationFooter
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={filteredLogs.length}
            pageSize={PAGE_SIZE}
            itemCountOnPage={paginatedLogs.length}
            noun="events"
            onPageChange={setCurrentPage}
          />
        }
      />
    </DashboardShell>
  );
}
