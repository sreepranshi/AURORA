import { useEffect, useMemo, useState } from 'react';
import { Loader } from '../../components/common/Loader';
import { StatusBanner } from '../../components/common/StatusBanner';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { useAuth } from '../../context/AuthContext';
import {
  ANALYTICS_TIMEFRAMES,
  ANALYTICS_VECTORS,
  getAnalyticsSnapshot,
} from '../../services/analyticsService';

const DONUT_RADIUS = 52;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

export function Analytics() {
  const { activeRole } = useAuth();

  const [timeframe, setTimeframe] = useState('30d');
  const [vector, setVector] = useState('All Threat Vectors');
  const [hoveredMonth, setHoveredMonth] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Analytics — AURORA Threat Database';
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    getAnalyticsSnapshot(timeframe, vector)
      .then((data) => {
        if (active) setSnapshot(data);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load analytics metrics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [timeframe, vector]);

  const timeframeMeta = ANALYTICS_TIMEFRAMES.find((t) => t.value === timeframe);

  const maxTrendValue = useMemo(() => {
    if (!snapshot?.trends?.length) return 10;
    const peak = Math.max(...snapshot.trends.map((t) => t.total), 10);
    return Math.ceil(peak / 5) * 5 || 10;
  }, [snapshot]);

  const yTicks = [maxTrendValue, Math.round((maxTrendValue * 2) / 3), Math.round(maxTrendValue / 3), 0];

  const donutSegments = useMemo(() => {
    if (!snapshot?.severity?.length) return [];
    const total = snapshot.severity.reduce((acc, item) => acc + item.count, 0) || 1;
    let offset = 0;
    return snapshot.severity.map((item) => {
      const length = (item.count / total) * DONUT_CIRCUMFERENCE;
      const segment = {
        ...item,
        dashArray: `${length} ${DONUT_CIRCUMFERENCE - length}`,
        dashOffset: -offset,
      };
      offset += length;
      return segment;
    });
  }, [snapshot]);

  const maxCategoryCount = useMemo(() => {
    if (!snapshot?.categories?.length) return 1;
    return Math.max(...snapshot.categories.map((c) => c.count), 1);
  }, [snapshot]);

  return (
    <DashboardShell pageTitle="Analytics" activeRole={activeRole}>
      {/* Page Header + Filter Dropdowns */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-lg">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            Intelligence Analytics
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Longitudinal threat distribution, incident velocity, and containment metrics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <select
            aria-label="Select analytics timeframe"
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value)}
            className="appearance-none rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors duration-state-change"
          >
            {ANALYTICS_TIMEFRAMES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by threat vector"
            value={vector}
            onChange={(e) => setVector(e.target.value)}
            className="appearance-none rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors duration-state-change"
          >
            {ANALYTICS_VECTORS.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <StatusBanner tone="error" message={error} />}

      {loading || !snapshot ? (
        <Loader label="Computing Intelligence Analytics..." />
      ) : (
        <>
          {/* KPI Row */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-lg items-stretch">
            {snapshot.kpis.map((kpi) => (
              <article
                key={kpi.label}
                data-component-id="card-elevated"
                data-component-type="card"
                data-component-variant="elevated"
                className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-sm"
              >
                <span className="font-label text-label-md text-on-surface-variant">{kpi.label}</span>
                <span className={`font-headline text-display-lg tabular-nums ${kpi.valueClass}`}>
                  {kpi.value}
                </span>
                <span className={`font-label text-label-md tabular-nums ${kpi.detailClass}`}>
                  {kpi.detail}
                </span>
              </article>
            ))}
          </section>

          {/* Middle Row: Incident Trends Over Time (8 cols) + Severity Distribution (4 cols) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
            {/* Grouped Monthly Bar Chart */}
            <article className="lg:col-span-8 bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
              <header className="flex flex-wrap items-start justify-between gap-gutter-md">
                <div>
                  <h2 className="font-title text-title-lg text-on-surface">
                    Incident Trends Over Time
                  </h2>
                  <p className="font-body text-body-md text-on-surface-variant">
                    Monthly incident volume by containment outcome ({timeframeMeta?.subtitleRange ?? 'Jun – Nov 2026'})
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-gutter-md">
                  {hoveredMonth && (
                    <span className="font-mono text-mono-sm text-on-surface bg-surface-container-high border border-outline-variant rounded-sm px-gutter-sm py-0.5 tabular-nums">
                      {hoveredMonth.month}: {hoveredMonth.total} total · {hoveredMonth.resolved} resolved
                    </span>
                  )}
                  <span className="inline-flex items-center gap-gutter-xs font-label text-label-md text-primary">
                    <span className="w-2.5 h-2.5 rounded-full bg-primary" aria-hidden="true" />
                    Total Incidents
                  </span>
                  <span className="inline-flex items-center gap-gutter-xs font-label text-label-md text-secondary">
                    <span className="w-2.5 h-2.5 rounded-full bg-secondary" aria-hidden="true" />
                    Resolved
                  </span>
                </div>
              </header>

              <div className="w-full h-64">
                <svg
                  viewBox="0 0 680 220"
                  className="w-full h-full"
                  role="img"
                  aria-label="Monthly incident volume by containment outcome"
                  onMouseLeave={() => setHoveredMonth(null)}
                >
                  {yTicks.map((tick, idx) => {
                    const y = 26 + idx * 52;
                    return (
                      <g key={`${tick}-${idx}`}>
                        <line
                          x1="44"
                          y1={y}
                          x2="660"
                          y2={y}
                          stroke="#3C4948"
                          strokeWidth="0.75"
                          strokeDasharray="3 3"
                        />
                        <text
                          x="32"
                          y={y + 4}
                          textAnchor="end"
                          fill="#859492"
                          fontSize="11"
                          fontFamily="Red Hat Mono, monospace"
                        >
                          {tick}
                        </text>
                      </g>
                    );
                  })}

                  {snapshot.trends.map((item, idx) => {
                    const groupX = 74 + idx * 98;
                    const chartBottom = 182;
                    const chartHeight = 156;
                    const totalHeight = (item.total / maxTrendValue) * chartHeight;
                    const resolvedHeight = (item.resolved / maxTrendValue) * chartHeight;
                    const isLatest = idx === snapshot.trends.length - 1;
                    const isHovered = hoveredMonth?.month === item.month;

                    return (
                      <g
                        key={item.month}
                        onMouseEnter={() => setHoveredMonth(item)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={groupX - 10}
                          y="20"
                          width="76"
                          height="185"
                          fill={isHovered ? '#1F2C31' : 'transparent'}
                          fillOpacity={isHovered ? '0.45' : '0'}
                          rx="6"
                        />
                        <rect
                          x={groupX}
                          y={chartBottom - totalHeight}
                          width="24"
                          height={totalHeight}
                          rx="4"
                          fill={isLatest || isHovered ? '#5FF3EC' : '#38D6D0'}
                          fillOpacity={isLatest || isHovered ? '1' : '0.78'}
                        />
                        <rect
                          x={groupX + 30}
                          y={chartBottom - resolvedHeight}
                          width="24"
                          height={resolvedHeight}
                          rx="4"
                          fill="#74D8C5"
                          fillOpacity={isLatest || isHovered ? '0.68' : '0.45'}
                        />
                        <text
                          x={groupX + 27}
                          y="204"
                          textAnchor="middle"
                          fill={isLatest || isHovered ? '#D7E5EC' : '#859492'}
                          fontSize="11"
                          fontFamily="Red Hat Mono, monospace"
                        >
                          {item.month}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </article>

            {/* Severity Distribution Donut */}
            <article className="lg:col-span-4 bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-lg">
              <header>
                <h2 className="font-title text-title-lg text-on-surface">Severity Distribution</h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  Across {snapshot.totalProfiles} active &amp; archived profiles
                </p>
              </header>

              <div className="flex items-center justify-center py-gutter-sm">
                <div className="relative w-40 h-40 flex items-center justify-center">
                  <svg
                    viewBox="0 0 140 140"
                    className="w-full h-full -rotate-90"
                    role="img"
                    aria-label="Severity distribution donut chart"
                  >
                    <circle
                      cx="70"
                      cy="70"
                      r={DONUT_RADIUS}
                      fill="none"
                      stroke="#1F2C31"
                      strokeWidth="18"
                    />
                    {donutSegments.map((seg) => (
                      <circle
                        key={seg.label}
                        cx="70"
                        cy="70"
                        r={DONUT_RADIUS}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="18"
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                      />
                    ))}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                    <span className="font-headline text-headline-lg text-on-surface tabular-nums leading-tight">
                      {snapshot.totalProfiles}
                    </span>
                    <span className="font-body text-label-md text-on-surface-variant">Profiles</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-gutter-sm">
                {snapshot.severity.map((item) => (
                  <div
                    key={item.label}
                    className="bg-surface-container-low border border-outline-variant rounded-sm px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm"
                  >
                    <span className={`font-label text-label-md ${item.labelClass}`}>
                      {item.label}
                    </span>
                    <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                      {item.count}
                    </span>
                  </div>
                ))}
              </div>
            </article>
          </section>

          {/* Bottom Row: Threat Category Distribution (6 cols) + Record Status Breakdown (6 cols) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
            {/* Threat Category Distribution */}
            <article className="lg:col-span-6 bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-lg">
              <header>
                <h2 className="font-title text-title-lg text-on-surface">
                  Threat Category Distribution
                </h2>
              </header>

              <div className="flex flex-col gap-gutter-md">
                {snapshot.categories.map((item) => {
                  const widthPercent = Math.round((item.count / maxCategoryCount) * 100);
                  return (
                    <div
                      key={item.label}
                      className="grid grid-cols-12 items-center gap-gutter-md"
                    >
                      <span className="col-span-5 sm:col-span-4 font-body text-body-md text-on-surface truncate">
                        {item.label}
                      </span>
                      <div className="col-span-5 sm:col-span-7 h-2.5 rounded-full bg-surface-container-lowest overflow-hidden">
                        <div
                          className={`h-full ${item.barClass} rounded-full transition-all duration-surface-enter`}
                          style={{ width: `${item.count > 0 ? Math.max(widthPercent, 6) : 0}%` }}
                        />
                      </div>
                      <span className="col-span-2 sm:col-span-1 text-right font-mono text-mono-sm text-on-surface tabular-nums">
                        {item.count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </article>

            {/* Record Status Breakdown */}
            <article className="lg:col-span-6 bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-lg">
              <header>
                <h2 className="font-title text-title-lg text-on-surface">Record Status Breakdown</h2>
              </header>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                {snapshot.statuses.map((item) => (
                  <div
                    key={item.label}
                    className="bg-surface-container-low border border-outline-variant rounded-sm p-gutter-lg flex flex-col gap-gutter-xs"
                  >
                    <span className={`font-label text-label-md ${item.labelClass}`}>
                      {item.label}
                    </span>
                    <span className="font-headline text-headline-md text-on-surface tabular-nums">
                      {item.count}
                    </span>
                  </div>
                ))}
              </div>
            </article>
          </section>
        </>
      )}
    </DashboardShell>
  );
}
