import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DataTable } from '../../components/common/DataTable';
import { MaterialIcon } from '../../components/common/MaterialIcon';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ACCESS_ROLES } from '../../config/permissions';
import { ROUTES } from '../../config/routes';

export function DashboardOverview({
  activeRole,
  title = 'Intelligence Overview',
  subtitle,
  kpis = [],
  tableTitle = 'Recently Updated Intelligence Records',
  records = [],
  trendPoints = [],
  categoryMix = [],
  auditSummary = { lastSyncLabel: 'Live DB Sync' },
  quickActions = [],
  searchQuery = '',
}) {
  const navigate = useNavigate();
  const [hoveredPoint, setHoveredPoint] = useState(null);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (item) =>
        item.id.toLowerCase().includes(q) ||
        item.record.toLowerCase().includes(q) ||
        item.severity.toLowerCase().includes(q) ||
        item.status.toLowerCase().includes(q)
    );
  }, [records, searchQuery]);

  const loggedPoints = trendPoints.map((pt) => `${pt.x},${pt.loggedY}`).join(' ');
  const resolvedPoints = trendPoints.map((pt) => `${pt.x},${pt.resolvedY}`).join(' ');
  const areaPath =
    trendPoints.length > 0
      ? `M${trendPoints.map((pt) => `${pt.x},${pt.loggedY}`).join(' L')} L${
          trendPoints[trendPoints.length - 1].x
        },170 L${trendPoints[0].x},170 Z`
      : '';

  const tableColumns = [
    {
      key: 'id',
      label: 'ID',
      cellClassName: 'font-mono text-mono-sm text-primary tabular-nums whitespace-nowrap',
    },
    {
      key: 'record',
      label: 'Record',
      cellClassName: 'font-body text-body-md text-on-surface',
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
      key: 'updated',
      label: 'Updated',
      align: 'right',
      cellClassName:
        'font-mono text-mono-sm text-on-surface-variant tabular-nums whitespace-nowrap',
    },
  ];

  const handleRowClick = (row) => {
    if (row.type === 'incident') {
      navigate(`/incident-archive/${row.id}`);
    } else if (row.type === 'organisation') {
      navigate(`/organisations/${row.id}`);
    } else {
      navigate(`/threat-profiles/${row.id}`);
    }
  };

  return (
    <>
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-lg">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">{title}</h1>
          <p id="dashboard-subtitle" className="font-body text-body-md text-on-surface-variant">
            {subtitle}
          </p>
        </div>
      </div>

      {/* KPI Summary Row */}
      <section
        id="kpi-grid"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-lg items-stretch"
      >
        {kpis.map((kpi) => (
          <article
            key={kpi.label}
            data-component-id="card-elevated"
            data-component-type="card"
            data-component-variant="elevated"
            className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-md"
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-on-surface-variant">{kpi.label}</span>
              <MaterialIcon name={kpi.icon} className={`${kpi.iconClass} text-[20px] shrink-0`} />
            </div>
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <span className="font-headline text-display-lg text-on-surface tabular-nums">
                {kpi.value}
              </span>
              <span className={`font-label text-label-md ${kpi.deltaClass} tabular-nums`}>
                {kpi.delta}
              </span>
            </div>
          </article>
        ))}
      </section>

      {/* Charts & Distribution Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
        {/* Incident Trends Chart (8 cols) */}
        <article className="lg:col-span-8 bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
          <header className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-title text-title-lg text-on-surface">
                Incident Trends (30 Days)
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Daily logged incidents vs. mitigated resolutions
              </p>
            </div>
            <div className="flex items-center gap-gutter-md">
              {hoveredPoint ? (
                <span className="font-mono text-mono-sm text-on-surface bg-surface-container-high border border-outline-variant rounded-sm px-gutter-sm py-0.5 tabular-nums">
                  {hoveredPoint.date}: {hoveredPoint.logged} logged · {hoveredPoint.resolved}{' '}
                  resolved
                </span>
              ) : null}
              <span className="inline-flex items-center gap-gutter-xs font-label text-label-md text-primary">
                <span className="w-2.5 h-2.5 rounded-full bg-primary" aria-hidden="true" />
                Logged
              </span>
              <span className="inline-flex items-center gap-gutter-xs font-label text-label-md text-secondary">
                <span className="w-2.5 h-2.5 rounded-full bg-secondary" aria-hidden="true" />
                Resolved
              </span>
            </div>
          </header>

          <div className="w-full h-56">
            {trendPoints.length === 0 ? (
              <div className="w-full h-full flex items-center justify-center font-body text-body-md text-on-surface-variant border border-dashed border-outline-variant rounded-sm">
                No incident trend data recorded yet.
              </div>
            ) : (
              <svg
                viewBox="0 0 680 200"
                className="w-full h-full"
                role="img"
                aria-label="Incident trends chart over 30 days"
                onMouseLeave={() => setHoveredPoint(null)}
              >
                <defs>
                  <linearGradient id="dash-area" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#5FF3EC" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#5FF3EC" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <g stroke="#3C4948" strokeWidth="0.75" strokeDasharray="3 3">
                  <line x1="36" y1="30" x2="664" y2="30" />
                  <line x1="36" y1="80" x2="664" y2="80" />
                  <line x1="36" y1="130" x2="664" y2="130" />
                  <line x1="36" y1="170" x2="664" y2="170" />
                </g>
                {areaPath && <path d={areaPath} fill="url(#dash-area)" />}
                {loggedPoints && (
                  <polyline
                    points={loggedPoints}
                    fill="none"
                    stroke="#5FF3EC"
                    strokeWidth="2.25"
                    strokeLinejoin="round"
                  />
                )}
                {resolvedPoints && (
                  <polyline
                    points={resolvedPoints}
                    fill="none"
                    stroke="#74D8C5"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                  />
                )}
                {trendPoints.map((pt) => (
                  <g
                    key={pt.date}
                    onMouseEnter={() => setHoveredPoint(pt)}
                    className="cursor-pointer"
                  >
                    <rect x={pt.x - 18} y="20" width="36" height="160" fill="transparent" />
                    {hoveredPoint?.date === pt.date && (
                      <>
                        <line
                          x1={pt.x}
                          y1="26"
                          x2={pt.x}
                          y2="170"
                          stroke="#5FF3EC"
                          strokeOpacity="0.35"
                          strokeWidth="1"
                        />
                        <circle cx={pt.x} cy={pt.loggedY} r="4" fill="#5FF3EC" />
                        <circle cx={pt.x} cy={pt.resolvedY} r="3.5" fill="#74D8C5" />
                      </>
                    )}
                  </g>
                ))}
                <g fill="#859492" fontSize="11" fontFamily="Red Hat Mono, monospace">
                  {trendPoints.map((pt, idx) =>
                    idx === 0 ||
                    idx === trendPoints.length - 1 ||
                    idx === Math.floor(trendPoints.length / 2) ? (
                      <text key={pt.date} x={pt.x} y="192" textAnchor="middle">
                        {pt.date}
                      </text>
                    ) : null
                  )}
                </g>
              </svg>
            )}
          </div>
        </article>

        {/* Threat Category Mix (4 cols) */}
        <article className="lg:col-span-4 bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-lg">
          <header>
            <h2 className="font-title text-title-lg text-on-surface">Threat Category Mix</h2>
            <p className="font-body text-body-md text-on-surface-variant">
              Active profiles by primary vector
            </p>
          </header>
          {categoryMix.length === 0 ? (
            <p className="font-body text-body-md text-on-surface-variant">
              No threat category metrics available.
            </p>
          ) : (
            <div className="flex flex-col gap-gutter-md">
              {categoryMix.map((item) => (
                <div key={item.label} className="flex flex-col gap-gutter-xs">
                  <div className="flex justify-between font-label text-label-md">
                    <span className="text-on-surface">{item.label}</span>
                    <span className={`font-mono ${item.textClass} tabular-nums`}>
                      {item.percent}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-surface-container-lowest overflow-hidden">
                    <div
                      className={`h-full ${item.barClass} rounded-full`}
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      {/* Bottom Row: Records Table + Role-Specific Quick Actions */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
        <div className="lg:col-span-8">
          <DataTable
            title={tableTitle}
            headerAction={
              <Link
                to={ROUTES.THREAT_PROFILES}
                className="font-label text-label-lg text-primary hover:underline shrink-0"
              >
                View All
              </Link>
            }
            columns={tableColumns}
            rows={filteredRecords}
            onRowClick={handleRowClick}
          />
        </div>

        <div
          id="role-side-panel"
          className="lg:col-span-4 bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-lg"
        >
          <div>
            <h2 className="font-title text-title-lg text-on-surface mb-gutter-xs">Quick Actions</h2>
            <p className="font-body text-body-md text-on-surface-variant mb-gutter-lg">
              Permitted operations for {activeRole} role
            </p>
            <div className="flex flex-col gap-gutter-sm">
              {activeRole === ACCESS_ROLES.VIEWER && (
                <div className="rounded-sm bg-surface-container-low border border-outline-variant p-gutter-md flex items-start gap-gutter-sm">
                  <MaterialIcon name="visibility" className="text-info text-[18px] mt-0.5 shrink-0" />
                  <span className="font-body text-body-md text-on-surface-variant">
                    Read-only access enabled. Editing, deletions, user management, and system logs
                    are restricted.
                  </span>
                </div>
              )}

              {quickActions.map((action) => (
                <Link
                  key={action.label}
                  to={action.to}
                  className={
                    action.primary
                      ? 'flex items-center justify-between px-gutter-md py-gutter-sm rounded-sm bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change'
                      : 'flex items-center justify-between px-gutter-md py-gutter-sm rounded-sm bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-lg hover:bg-surface-container-highest transition-colors duration-state-change'
                  }
                >
                  <span className="flex items-center gap-gutter-sm">
                    <MaterialIcon name={action.icon} className="text-[18px]" />
                    <span>{action.label}</span>
                  </span>
                  <MaterialIcon name="arrow_forward" className="text-[18px]" />
                </Link>
              ))}
            </div>
          </div>

          <div className="pt-gutter-md border-t border-outline-variant flex items-center justify-between">
            <span className="font-mono text-mono-sm text-outline">{auditSummary.lastSyncLabel}</span>
            {activeRole !== ACCESS_ROLES.VIEWER ? (
              <Link
                to={ROUTES.ACTIVITY_LOGS}
                className="font-label text-label-md text-primary hover:underline"
              >
                Audit Logs
              </Link>
            ) : (
              <span className="font-mono text-mono-sm text-outline">Read-only</span>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
