import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PermissionGuard } from '../../../components/access/PermissionGuard';
import { AssociatedOrganisationsCard } from '../../../components/common/AssociatedOrganisationsCard';
import { Button } from '../../../components/common/Button';
import { ConfirmDeleteDialog } from '../../../components/common/ConfirmDeleteDialog';
import { Loader } from '../../../components/common/Loader';
import { MaterialIcon } from '../../../components/common/MaterialIcon';
import { ModalDialog } from '../../../components/common/ModalDialog';
import { StatusBadge } from '../../../components/common/StatusBadge';
import { StatusBanner } from '../../../components/common/StatusBanner';
import { TimelineList } from '../../../components/common/TimelineList';
import { DashboardShell } from '../../../components/layout/DashboardShell';
import { ROUTES } from '../../../config/routes';
import { useAuth } from '../../../context/AuthContext';
import { usePermissions } from '../../../hooks/usePermissions';
import { logExportEvent } from '../../../services/activityLogService';
import { downloadTextFile } from '../../../services/exportService';
import {
  INCIDENT_CLASSIFICATIONS,
  INCIDENT_ENTITY_TYPES,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  deleteIncident,
  getIncidentById,
  updateIncident,
} from '../../../services/incidentService';
import {
  getOrganisations,
  getOrganisationsByIncidentId,
  linkOrganisationIncident,
  unlinkOrganisationIncident,
} from '../../../services/organisationService';
import { formatIncidentCaseMarkdown } from '../../../utils/reportFormatter';

export function IncidentDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { activeRole } = useAuth();
  const { canEditOrganisation } = usePermissions(activeRole);

  const [incident, setIncident] = useState(null);
  const [linkedOrganisations, setLinkedOrganisations] = useState([]);
  const [allOrganisations, setAllOrganisations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorNotice, setErrorNotice] = useState('');

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState('');

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  const loadIncident = useCallback(async () => {
    setLoading(true);
    setErrorNotice('');
    try {
      const [loadedIncident, linkedOrgs, allOrgs] = await Promise.all([
        getIncidentById(id),
        getOrganisationsByIncidentId(id),
        getOrganisations(),
      ]);
      setIncident(loadedIncident);
      setLinkedOrganisations(linkedOrgs);
      setAllOrganisations(allOrgs);
    } catch (err) {
      setErrorNotice(err?.message || 'Unable to load incident details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setActionNotice('');
    loadIncident();
  }, [loadIncident]);

  useEffect(() => {
    document.title = incident
      ? `${incident.id} — AURORA Threat Database`
      : 'Incident Details — AURORA Threat Database';
  }, [incident]);

  const handleLinkOrganisation = async (orgId) => {
    if (!incident) return;
    setErrorNotice('');
    try {
      await linkOrganisationIncident(orgId, incident.id);
      setLinkedOrganisations(await getOrganisationsByIncidentId(incident.id));
      setActionNotice(`Associated ${incident.id} with ${orgId}.`);
    } catch (err) {
      setErrorNotice(err?.message || 'Unable to link organisation.');
    }
  };

  const handleUnlinkOrganisation = async (orgId) => {
    if (!incident) return;
    setErrorNotice('');
    try {
      await unlinkOrganisationIncident(orgId, incident.id);
      setLinkedOrganisations(await getOrganisationsByIncidentId(incident.id));
      setActionNotice(`Removed ${incident.id} association from ${orgId}.`);
    } catch (err) {
      setErrorNotice(err?.message || 'Unable to unlink organisation.');
    }
  };

  const handleOpenEdit = () => {
    if (!incident) return;
    setEditError('');
    setEditForm({
      title: incident.title,
      entityType: incident.entityType ?? INCIDENT_ENTITY_TYPES[0],
      classification: incident.classification,
      severity: incident.severity,
      status: incident.status,
      locationDetail: incident.locationDetail,
      affectedScope: incident.affectedScope,
      commander: incident.commander,
      sourceIp: incident.sourceIp,
      containmentAction: incident.containmentAction,
      summary: incident.summary,
      findings: incident.findings,
    });
    setEditOpen(true);
  };

  const handleEditSubmit = async (event) => {
    event.preventDefault();
    if (!incident || !editForm) return;
    setSaving(true);
    setEditError('');
    try {
      const updated = await updateIncident(incident.id, {
        ...editForm,
        location: editForm.locationDetail.split('(')[0].trim() || incident.location,
      });
      setIncident(updated);
      setEditOpen(false);
      setActionNotice(`Incident ${incident.id} updated.`);
    } catch (err) {
      setEditError(err?.message || 'Unable to update incident.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCase = () => {
    if (!incident) return;
    downloadTextFile(`${incident.id}-case-report.md`, formatIncidentCaseMarkdown(incident));
    logExportEvent({
      action: `Exported incident case report (${incident.id}-case-report.md)`,
      recordRef: incident.id,
      recordRoute: `/incident-archive/${incident.id}`,
    });
    setActionNotice(`Case report ${incident.id}-case-report.md exported.`);
  };

  const handleConfirmDelete = async () => {
    if (!incident) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteIncident(incident.id);
      setDeleteOpen(false);
      navigate(ROUTES.INCIDENT_ARCHIVE, { replace: true });
    } catch (err) {
      setDeleteError(err?.message || 'Unable to delete incident.');
    } finally {
      setDeleting(false);
    }
  };

  const breadcrumbs = [
    { label: 'Incident Archive', to: ROUTES.INCIDENT_ARCHIVE },
    { label: incident ? incident.id : id ?? 'Details', mono: true },
  ];

  const statusBadgeLabel =
    incident?.status === 'Investigating' ? 'Under Investigation' : incident?.status ?? '';

  return (
    <DashboardShell
      pageTitle={incident ? incident.id : 'Incident Details'}
      breadcrumbs={breadcrumbs}
      activeRole={activeRole}
    >
      {/* Top Back Link & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <Link
          to={ROUTES.INCIDENT_ARCHIVE}
          className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-on-surface-variant hover:text-primary transition-colors duration-state-change"
        >
          <MaterialIcon name="arrow_back" className="text-[18px]" />
          <span>Back to Incident Archive</span>
        </Link>

        {incident && (
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <Button type="button" variant="secondary" icon="share" onClick={handleExportCase}>
              Export Case
            </Button>
            <PermissionGuard permission="canDeleteIncident" overrideRole={activeRole}>
              <Button
                type="button"
                variant="danger"
                icon="delete"
                onClick={() => {
                  setDeleteError('');
                  setDeleteOpen(true);
                }}
              >
                Delete
              </Button>
            </PermissionGuard>
            <PermissionGuard permission="canLogIncident" overrideRole={activeRole}>
              <Button type="button" variant="primary" icon="edit_square" onClick={handleOpenEdit}>
                Edit Incident
              </Button>
            </PermissionGuard>
          </div>
        )}
      </div>

      {actionNotice && <StatusBanner tone="success" message={actionNotice} />}
      {errorNotice && <StatusBanner tone="error" message={errorNotice} />}

      {loading ? (
        <Loader label="Loading Incident Forensics..." />
      ) : !incident ? (
        <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl">
          <h1 className="font-headline text-headline-md text-on-surface">
            Incident Record Not Found
          </h1>
          <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
            No archived incident matched identifier{' '}
            <span className="font-mono text-primary">{id}</span>.
          </p>
        </section>
      ) : (
        <>
          {/* Hero Summary Card */}
          <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-sm max-w-3xl">
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <span className="inline-flex px-gutter-sm py-0.5 rounded-sm bg-surface-container-lowest border border-outline-variant font-mono text-mono-sm text-primary tabular-nums">
                    {incident.id}
                  </span>
                  <StatusBadge
                    kind="severity"
                    value={incident.severity}
                    label={`${incident.severity} Severity`}
                  />
                  <StatusBadge
                    kind="status"
                    value={incident.status}
                    label={statusBadgeLabel}
                  />
                </div>

                <h1 className="font-headline text-headline-lg text-on-surface">
                  {incident.title}
                </h1>
                <p className="font-body text-body-md text-on-surface-variant">
                  {incident.summary}
                </p>
              </div>

              {/* Incident Commander Box */}
              <div className="w-full sm:w-72 bg-surface-container-low border border-outline-variant rounded-sm p-gutter-md flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">
                  Incident Commander
                </span>
                <span className="font-title text-title-md text-on-surface">
                  {incident.commander}
                </span>
                <span className="font-mono text-mono-sm text-primary">{incident.responseSla}</span>
              </div>
            </div>

            {/* 5-Column Metadata Row */}
            <div className="pt-gutter-lg border-t border-outline-variant grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-outline">Entity Type</span>
                <span className="font-label text-label-lg text-on-surface">
                  {incident.entityType}
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-outline">Classification</span>
                <span className="font-label text-label-lg text-on-surface">
                  {incident.classification}
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-outline">Date &amp; Time</span>
                <span className="font-mono text-mono-md text-on-surface tabular-nums">
                  {incident.dateTime}
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-outline">Location</span>
                <span className="font-label text-label-lg text-on-surface">
                  {incident.locationDetail}
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-outline">Affected Scope</span>
                <span className="font-label text-label-lg text-on-surface">
                  {incident.affectedScope}
                </span>
              </div>
            </div>
          </section>

          {/* Main 2-Column Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
            <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
              <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
                <header className="flex items-center gap-gutter-sm">
                  <MaterialIcon name="description" className="text-primary text-[20px]" />
                  <h2 className="font-title text-title-lg text-on-surface">
                    Incident Overview &amp; Findings
                  </h2>
                </header>

                <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
                  {incident.findings}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                  <div className="bg-surface-container-low border border-outline-variant rounded-sm p-gutter-md flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-outline">
                      Source IP Observed
                    </span>
                    <span className="font-mono text-mono-sm text-on-surface break-all">
                      {incident.sourceIp}
                    </span>
                  </div>
                  <div className="bg-surface-container-low border border-outline-variant rounded-sm p-gutter-md flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-outline">
                      Containment Action
                    </span>
                    <span className="font-body text-body-md text-primary">
                      {incident.containmentAction}
                    </span>
                  </div>
                </div>
              </article>

              <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
                <header className="flex items-center gap-gutter-sm">
                  <MaterialIcon name="shield_lock" className="text-primary text-[20px]" />
                  <h2 className="font-title text-title-lg text-on-surface">
                    Related Threat Profiles
                  </h2>
                </header>

                {incident.relatedThreats.length === 0 ? (
                  <div className="bg-surface-container-low border border-outline-variant rounded-sm p-gutter-md font-body text-body-md text-on-surface-variant">
                    No threat profiles are currently correlated to this incident.
                  </div>
                ) : (
                  <div className="flex flex-col gap-gutter-sm">
                    {incident.relatedThreats.map((threat) => (
                      <Link
                        key={threat.id}
                        to={`/threat-profiles/${threat.id}`}
                        className="bg-surface-container-low border border-outline-variant rounded-sm p-gutter-md hover:bg-surface-container-high transition-colors duration-state-change flex items-center justify-between gap-gutter-md"
                      >
                        <div className="flex flex-col gap-gutter-xs min-w-0">
                          <div className="flex items-center gap-gutter-sm">
                            <span className="font-mono text-mono-sm text-primary tabular-nums">
                              {threat.id}
                            </span>
                            <StatusBadge kind="severity" value={threat.severity} />
                          </div>
                          <span className="font-title text-title-md text-on-surface">
                            {threat.name}
                          </span>
                          <span className="font-body text-body-md text-on-surface-variant">
                            {threat.detail}
                          </span>
                        </div>
                        <MaterialIcon
                          name="arrow_forward"
                          className="text-primary text-[18px] shrink-0"
                        />
                      </Link>
                    ))}
                  </div>
                )}
              </article>

              <AssociatedOrganisationsCard
                organisations={linkedOrganisations}
                allOrganisations={allOrganisations}
                canManageLinks={canEditOrganisation}
                onLinkOrganisation={handleLinkOrganisation}
                onUnlinkOrganisation={handleUnlinkOrganisation}
              />
            </div>

            <div className="lg:col-span-4 flex flex-col gap-gutter-lg">
              <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
                <header className="flex items-center gap-gutter-sm">
                  <MaterialIcon name="timeline" className="text-primary text-[20px]" />
                  <h2 className="font-title text-title-lg text-on-surface">
                    Recorded Updates &amp; Timeline
                  </h2>
                </header>

                <TimelineList entries={incident.timeline} />
              </article>

              <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
                <header>
                  <h2 className="font-title text-title-lg text-on-surface">
                    Related Incident Records
                  </h2>
                </header>

                {incident.relatedIncidents.length === 0 ? (
                  <p className="font-body text-body-md text-on-surface-variant">
                    No related incident records linked.
                  </p>
                ) : (
                  <div className="flex flex-col gap-gutter-sm">
                    {incident.relatedIncidents.map((rel) => (
                      <Link
                        key={rel.id}
                        to={`/incident-archive/${rel.id}`}
                        className="bg-surface-container-low border border-outline-variant rounded-sm p-gutter-md hover:bg-surface-container-high transition-colors duration-state-change flex items-center justify-between gap-gutter-sm"
                      >
                        <div className="flex flex-col gap-gutter-xs min-w-0">
                          <span className="font-mono text-mono-sm text-primary tabular-nums">
                            {rel.id}
                          </span>
                          <span className="font-title text-title-md text-on-surface truncate">
                            {rel.title}
                          </span>
                        </div>
                        <StatusBadge kind="status" value={rel.status} />
                      </Link>
                    ))}
                  </div>
                )}
              </article>
            </div>
          </div>
        </>
      )}

      {/* Edit Incident Modal */}
      {editForm && (
        <ModalDialog
          open={editOpen}
          titleId="edit-incident-modal-title"
          title={`Edit ${incident?.id ?? 'Incident'}`}
          subtitle="Update incident classification, status, containment actions, or findings."
          onClose={() => !saving && setEditOpen(false)}
        >
          <form onSubmit={handleEditSubmit} className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">
                Incident Title
              </span>
              <input
                type="text"
                required
                autoFocus
                value={editForm.title}
                onChange={(e) => setEditForm((prev) => ({ ...prev, title: e.target.value }))}
                className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">
                  Entity Type
                </span>
                <select
                  value={editForm.entityType}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, entityType: e.target.value }))}
                  className="appearance-none w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                >
                  {INCIDENT_ENTITY_TYPES.map((entityType) => (
                    <option key={entityType} value={entityType}>
                      {entityType}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">
                  Classification
                </span>
                <select
                  value={editForm.classification}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, classification: e.target.value }))
                  }
                  className="appearance-none w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                >
                  {[...INCIDENT_CLASSIFICATIONS, 'Supply Chain Integrity', 'Initial Access']
                    .filter((v, i, a) => a.indexOf(v) === i)
                    .map((classification) => (
                      <option key={classification} value={classification}>
                        {classification}
                      </option>
                    ))}
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">Severity</span>
                <select
                  value={editForm.severity}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, severity: e.target.value }))}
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
                  value={editForm.status}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, status: e.target.value }))}
                  className="appearance-none w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                >
                  {[...INCIDENT_STATUSES, 'Mitigated'].map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">Location</span>
                <input
                  type="text"
                  value={editForm.locationDetail}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, locationDetail: e.target.value }))
                  }
                  className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">
                  Affected Scope
                </span>
                <input
                  type="text"
                  value={editForm.affectedScope}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, affectedScope: e.target.value }))
                  }
                  className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">
                  Source IP Observed
                </span>
                <input
                  type="text"
                  value={editForm.sourceIp}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, sourceIp: e.target.value }))}
                  className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-mono text-mono-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">
                  Containment Action
                </span>
                <input
                  type="text"
                  value={editForm.containmentAction}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, containmentAction: e.target.value }))
                  }
                  className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">
                Incident Overview &amp; Findings
              </span>
              <textarea
                rows={3}
                value={editForm.findings}
                onChange={(e) => setEditForm((prev) => ({ ...prev, findings: e.target.value }))}
                className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            {editError && <StatusBanner tone="error" message={editError} />}

            <div className="flex items-center justify-end gap-gutter-md pt-gutter-sm border-t border-outline-variant">
              <Button
                type="button"
                variant="secondary"
                disabled={saving}
                onClick={() => setEditOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" icon="save" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </ModalDialog>
      )}

      <ConfirmDeleteDialog
        open={deleteOpen}
        title="Delete Incident Record"
        entityLabel={incident ? `${incident.title} (${incident.id})` : ''}
        consequence="Deleting this incident permanently removes it from the AURORA Incident Archive."
        confirmLabel="Delete Incident"
        loading={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
        onClose={() => !deleting && setDeleteOpen(false)}
      />
    </DashboardShell>
  );
}
