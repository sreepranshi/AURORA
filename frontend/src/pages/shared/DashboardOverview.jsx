import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DataTable } from '../../components/common/DataTable';
import { MaterialIcon } from '../../components/common/MaterialIcon';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ACCESS_ROLES } from '../../config/permissions';
import { useAuth } from '../../context/AuthContext';
import { AUDIT_SUMMARY } from '../../services/activityLogService';
import { INCIDENT_TRENDS_30_DAYS } from '../../services/incidentService';
import {
  DASHBOARD_ROLE_DATA,
  RECENT_INTELLIGENCE_RECORDS,
  THREAT_CATEGORY_MIX,
} from '../../services/threatService';

const ROLE_ACTIONS = {
  [ACCESS_ROLES.ADMIN]: [
    {
      to: '/threat-profiles',
      label: 'Create Threat Profile',
      icon: 'add_moderator',
      primary: true,
    },
    {
      to: '/incident-archive',
      label: 'Log Incident Record',
      icon: 'note_add',
      primary: false,
    },
    {
      to: '/admin/users',
      label: 'Manage System Users',
      icon: 'manage_accounts',
      primary: false,
    },
  ],
  [ACCESS_ROLES.ANALYST]: [
    {
      to: '/threat-profiles',
      label: 'Draft Threat Profile',
      icon: 'add_moderator',
      primary: true,
    },
    {
      to: '/incident-archive',
      label: 'Submit Incident Finding',
      icon: 'note_add',
      primary: false,
    },
    {
      to: '/analytics',
      label: 'Open Analytical Views',
      icon: 'monitoring',
      primary: false,
    },
  ],
  [ACCESS_ROLES.VIEWER]: [
    {
      to: '/threat-profiles',
      label: 'Browse Published Threats',
      icon: 'shield_lock',
      primary: false,
    },
    {
      to: '/incident-archive',
      label: 'View Archived Incidents',
      icon: 'folder_managed',
      primary: false,
    },
  ],
};

const ROLE_TABS = [ACCESS_ROLES.ADMIN, ACCESS_ROLES.ANALYST, ACCESS_ROLES.VIEWER];
const ROLE_RANK = {
  [ACCESS_ROLES.VIEWER]: 1,
  [ACCESS_ROLES.ANALYST]: 2,
  [ACCESS_ROLES.ADMIN]: 3,
};

export function DashboardOverview({
  activeRole,
  onSwitchRole,
  searchQuery = '',
}) {
  const navigate = useNavigate();
  const { session } = useAuth();
  const [hoveredPoint, setHoveredPoint] = useState(null);
  const maxAllowedRank = ROLE_RANK[session?.role ?? ACCESS_ROLES.ADMIN] ?? 3;

  const roleConfig = DASHBOARD_ROLE_DATA[activeRole] ?? DASHBOARD_ROLE_DATA[ACCESS_ROLES.ADMIN];
  const quickActions = ROLE_ACTIONS[activeRole] ?? ROLE_ACTIONS[ACCESS_ROLES.ADMIN];

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return RECENT_INTELLIGENCE_RECORDS;
    return RECENT_INTELLIGENCE_RECORDS.filter(
      (item) =>
        item.id.toLowerCase().includes(q) ||
        item.record.toLowerCase().includes(q) ||
        item.severity.toLowerCase().includes(q) ||
        item.status.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const loggedPoints = INCIDENT_TRENDS_30_DAYS.map((pt) => `${pt.x},${pt.loggedY}`).join(' ');
  const resolvedPoints = INCIDENT_TRENDS_30_DAYS.map((pt) => `${pt.x},${pt.resolvedY}`).join(' ');
  const areaPath = `M${INCIDENT_TRENDS_30_DAYS.map((pt) => `${pt.x},${pt.loggedY}`).join(' L')} L664,170 L36,170 Z`;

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
      cellClassName: 'font-mono text-mono-sm text-on-surface-variant tabular-nums whitespace-nowrap',
    },
  ];

  const handleRowClick = (row) => {
    if (row.type === 'incident') {
      navigate(`/incident-archive/${row.id}`);
    } else {
      navigate(`/threat-profiles/${row.id}`);
    }
  };

  return (
    <>
      {/* Page Header + Role View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-lg">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">Intelligence Overview</h1>
          <p id="dashboard-subtitle" className="font-body text-body-md text-on-surface-variant">
            {roleConfig.subtitle}
          </p>
        </div>

        {/* Role View Switcher */}
        <div
          className="inline-flex items-center p-1 rounded-sm bg-surface-container border border-outline-variant"
          role="tablist"
          aria-label="Role view switcher"
        >
          {ROLE_TABS.map((role) => {
            const active = role === activeRole;
            const permitted = (ROLE_RANK[role] ?? 1) <= maxAllowedRank;
            return (
              <button
                key={role}
                type="button"
                role="tab"
                id={`tab-${role}`}
                aria-selected={active}
                disabled={!permitted}
                title={!permitted ? `Requires ${role} login privileges` : undefined}
                onClick={() => onSwitchRole(role)}
                className={
                  active
                    ? 'px-gutter-md py-1.5 rounded-sm bg-primary text-on-primary font-label text-label-md transition-colors duration-state-change'
                    : 'px-gutter-md py-1.5 rounded-sm text-on-surface-variant hover:text-on-surface font-label text-label-md transition-colors duration-state-change disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-on-surface-variant'
                }
              >
                {role} View
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Summary Row */}
      <section
        id="kpi-grid"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-lg items-stretch"
      >
        {roleConfig.kpis.map((kpi) => (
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
                  {hoveredPoint.date}: {hoveredPoint.logged} logged · {hoveredPoint.resolved} resolved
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
              <path d={areaPath} fill="url(#dash-area)" />
              <polyline
                points={loggedPoints}
                fill="none"
                stroke="#5FF3EC"
                strokeWidth="2.25"
                strokeLinejoin="round"
              />
              <polyline
                points={resolvedPoints}
                fill="none"
                stroke="#74D8C5"
                strokeWidth="2"
                strokeDasharray="4 3"
              />
              {INCIDENT_TRENDS_30_DAYS.map((pt) => (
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
                <text x="8" y="34">
                  40
                </text>
                <text x="8" y="84">
                  30
                </text>
                <text x="8" y="134">
                  20
                </text>
                <text x="14" y="174">
                  0
                </text>
                <text x="36" y="192">
                  Nov 01
                </text>
                <text x="240" y="192">
                  Nov 10
                </text>
                <text x="450" y="192">
                  Nov 20
                </text>
                <text x="624" y="192">
                  Nov 30
                </text>
              </g>
            </svg>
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
          <div className="flex flex-col gap-gutter-md">
            {THREAT_CATEGORY_MIX.map((item) => (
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
        </article>
      </section>

      {/* Bottom Row: Recently Updated Records + Role-Specific Quick Actions */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
        <div className="lg:col-span-8">
          <DataTable
            title="Recently Updated Intelligence Records"
            headerAction={
              <Link
                to="/threat-profiles"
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
                    Read-only access enabled. Editing, user management, and system logs are restricted.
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
            <span className="font-mono text-mono-sm text-outline">{AUDIT_SUMMARY.lastSyncLabel}</span>
            {activeRole !== ACCESS_ROLES.VIEWER ? (
              <Link to="/activity-logs" className="font-label text-label-md text-primary hover:underline">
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
