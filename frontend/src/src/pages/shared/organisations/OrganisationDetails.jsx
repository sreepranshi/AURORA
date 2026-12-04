import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PermissionGuard } from '../../../components/access/PermissionGuard';
import { Button } from '../../../components/common/Button';
import { ConfirmDeleteDialog } from '../../../components/common/ConfirmDeleteDialog';
import { DataTable } from '../../../components/common/DataTable';
import { Loader } from '../../../components/common/Loader';
import { MaterialIcon } from '../../../components/common/MaterialIcon';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { StatusBanner } from '../../../components/common/StatusBanner';
import { DashboardShell } from '../../../components/layout/DashboardShell';
import {
  ROUTES,
  getOrganisationReportRoute,
  getOrganisationThreatsRoute,
} from '../../../config/routes';
import { useAuth } from '../../../context/AuthContext';
import {
  deleteOrganisation,
  getOrganisationById,
} from '../../../services/organisationService';
import { OrganisationNavTabs } from './OrganisationNavTabs';

export function OrganisationDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { activeRole } = useAuth();

  const [org, setOrg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const loadOrg = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const loaded = await getOrganisationById(id);
      setOrg(loaded);
    } catch (err) {
      setLoadError(err?.message || 'Unable to load organisation details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrg();
  }, [loadOrg]);

  useEffect(() => {
    document.title = org
      ? `${org.name} — AURORA Threat Database`
      : 'Organisation Details — AURORA Threat Database';
  }, [org]);

  const handleConfirmDelete = async () => {
    if (!org) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteOrganisation(org.id);
      setDeleteOpen(false);
      navigate(ROUTES.ORGANISATIONS, { replace: true });
    } catch (err) {
      setDeleteError(err?.message || 'Unable to delete organisation.');
    } finally {
      setDeleting(false);
    }
  };

  const breadcrumbs = [
    { label: 'Organisations', to: ROUTES.ORGANISATIONS },
    { label: org ? org.id : id ?? 'Details', mono: true },
  ];

  const topThreatColumns = [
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
      key: 'severity',
      label: 'Severity',
      render: (row) => <StatusBadge kind="severity" value={row.severity} />,
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge kind="status" value={row.status} />,
    },
  ];

  return (
    <DashboardShell
      pageTitle={org ? org.id : 'Organisation Details'}
      breadcrumbs={breadcrumbs}
      activeRole={activeRole}
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <Link
          to={ROUTES.ORGANISATIONS}
          className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-sm bg-surface-container border border-outline-variant font-label text-label-md text-on-surface-variant hover:text-primary hover:border-primary/40 transition-colors duration-state-change"
        >
          <MaterialIcon name="arrow_back" className="text-[17px]" />
          <span>Back to Organisations</span>
        </Link>

        {org && (
          <PermissionGuard permission="canDeleteOrganisation" overrideRole={activeRole}>
            <Button
              type="button"
              variant="danger"
              icon="delete"
              onClick={() => {
                setDeleteError('');
                setDeleteOpen(true);
              }}
            >
              Delete Organisation
            </Button>
          </PermissionGuard>
        )}
      </div>

      {loadError && <StatusBanner tone="error" message={loadError} />}

      {loading ? (
        <Loader label="Loading Organisation Intelligence..." />
      ) : !org ? (
        <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl">
          <h1 className="font-headline text-headline-md text-on-surface">
            Organisation Not Found
          </h1>
          <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
            No monitored organisation matched identifier{' '}
            <span className="font-mono text-primary">{id}</span>.
          </p>
        </section>
      ) : (
        <>
          {/* Hero Summary Card */}
          <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
            <div className="flex flex-wrap items-start justify-between gap-gutter-lg">
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <span className="inline-flex px-gutter-sm py-0.5 rounded-sm bg-surface-container-lowest border border-outline-variant font-mono text-mono-sm text-primary tabular-nums">
                    {org.id}
                  </span>
                  <StatusBadge
                    kind="severity"
                    value={org.riskLevel}
                    label={`${org.riskLevel} Risk`}
                  />
                  <StatusBadge kind="status" value={org.status} />
                </div>

                <h1 className="font-headline text-headline-lg text-on-surface">{org.name}</h1>
                <p className="font-body text-body-md text-on-surface-variant">
                  {org.type} · {org.locationFull} · Primary Domain:{' '}
                  <span className="font-mono text-mono-sm text-primary">{org.domain}</span>
                </p>
              </div>

              <Link
                to={getOrganisationReportRoute(org.id)}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-sm bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change shrink-0"
              >
                <MaterialIcon name="description" className="text-[18px]" />
                <span>Intelligence Report</span>
              </Link>
            </div>

            <OrganisationNavTabs
              organisationId={org.id}
              threatCount={org.threatCount}
              incidentCount={org.incidentCount}
            />
          </section>

          {/* 4 KPI Cards Row */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-lg items-stretch">
            <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-md">
              <span className="font-label text-label-md text-on-surface-variant">
                Composite Risk Score
              </span>
              <span className="font-headline text-headline-lg text-error tabular-nums">
                {org.riskScore} / 100
              </span>
              <div className="h-1.5 rounded-full bg-surface-container-lowest overflow-hidden">
                <div
                  className="h-full bg-error rounded-full"
                  style={{ width: `${Math.min(100, Math.max(0, org.riskScore))}%` }}
                />
              </div>
            </article>

            <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-on-surface-variant">
                Associated Threats
              </span>
              <span className="font-headline text-headline-lg text-primary tabular-nums">
                {org.threatCount}
              </span>
              <span className="font-label text-label-md text-on-surface-variant">
                {org.severityBreakdown.map((s) => `${s.count} ${s.label}`).join(' · ')}
              </span>
            </article>

            <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-on-surface-variant">
                Recorded Incidents
              </span>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {org.incidentCount}
              </span>
              <span className="font-label text-label-md text-warning">
                {org.activeInvestigations} active investigations
              </span>
            </article>

            <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-on-surface-variant">
                Mitigation SLA
              </span>
              <span className="font-headline text-headline-lg text-success tabular-nums">
                {org.mitigationSla}
              </span>
              <span className="font-label text-label-md text-on-surface-variant">
                {org.meanContainment}
              </span>
            </article>
          </section>

          {/* Bottom 2-Column Row */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
            <div className="lg:col-span-8">
              <DataTable
                title="Top Associated Threats"
                headerAction={
                  <Link
                    to={getOrganisationThreatsRoute(org.id)}
                    className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
                  >
                    View All {org.threatCount} Threats
                  </Link>
                }
                columns={topThreatColumns}
                rows={org.associatedThreats.slice(0, 3)}
                emptyMessage="No threat profiles linked to this organisation."
                onRowClick={(row) => navigate(`/threat-profiles/${row.id}`)}
              />
            </div>

            <div className="lg:col-span-4 flex flex-col gap-gutter-lg">
              {/* Security Contact & Metadata */}
              <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-md">
                <h2 className="font-title text-title-lg text-on-surface">
                  Security Contact &amp; Metadata
                </h2>
                <div className="flex flex-col gap-gutter-sm pt-gutter-xs border-t border-outline-variant">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-body text-body-md text-outline">CISO / Lead</span>
                    <span className="font-label text-label-md text-on-surface">
                      {org.cisoName}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-body text-body-md text-outline">SOC Email</span>
                    <span className="font-mono text-mono-sm text-primary truncate">
                      {org.contactEmail}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-body text-body-md text-outline">Escalation Line</span>
                    <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                      {org.escalationLine}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-body text-body-md text-outline">Assigned Analyst</span>
                    <span className="font-label text-label-md text-on-surface">
                      {org.assignedAnalyst}
                    </span>
                  </div>
                </div>
              </article>

              {/* Recent Activity Summary */}
              <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-md">
                <h2 className="font-title text-title-lg text-on-surface">
                  Recent Activity Summary
                </h2>
                <ul className="flex flex-col gap-gutter-sm pt-gutter-xs border-t border-outline-variant">
                  {org.recentActivity.map((item) => (
                    <li
                      key={`${item.label}-${item.time}`}
                      className="flex items-center justify-between gap-gutter-sm"
                    >
                      <span className="font-body text-body-md text-on-surface-variant truncate">
                        {item.label}
                      </span>
                      <span className="font-mono text-mono-sm text-outline shrink-0">
                        {item.time}
                      </span>
                    </li>
                  ))}
                </ul>
              </article>
            </div>
          </section>
        </>
      )}

      <ConfirmDeleteDialog
        open={deleteOpen}
        title="Delete Monitored Organisation"
        entityLabel={org ? `${org.name} (${org.id})` : ''}
        consequence="Deleting this organisation permanently removes its monitoring record and unlinks associated threats and incidents."
        confirmLabel="Delete Organisation"
        loading={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
        onClose={() => !deleting && setDeleteOpen(false)}
      />
    </DashboardShell>
  );
}
