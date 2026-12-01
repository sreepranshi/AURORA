import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PermissionGuard } from '../../components/access/PermissionGuard';
import { Button } from '../../components/common/Button';
import { MaterialIcon } from '../../components/common/MaterialIcon';
import { ModalDialog } from '../../components/common/ModalDialog';
import { StatusBadge } from '../../components/common/StatusBadge';
import { StatusBanner } from '../../components/common/StatusBanner';
import { TimelineList } from '../../components/common/TimelineList';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { ACCESS_ROLES } from '../../config/permissions';
import { useAuth } from '../../context/AuthContext';
import {
  INCIDENT_CLASSIFICATIONS,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  getIncidentById,
  updateIncident,
} from '../../services/incidentService';

export function IncidentDetails() {
  const { id } = useParams();
  const { activeRole } = useAuth();

  const [incident, setIncident] = useState(() => getIncidentById(id));
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState(null);
  const [actionNotice, setActionNotice] = useState('');

  useEffect(() => {
    setIncident(getIncidentById(id));
    setActionNotice('');
  }, [id]);

  useEffect(() => {
    document.title = incident
      ? `${incident.id} — AURORA Threat Database`
      : 'Incident Details — AURORA Threat Database';
  }, [incident]);

  const handleOpenEdit = () => {
    if (!incident) return;
    setEditForm({
      title: incident.title,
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

  const handleEditSubmit = (event) => {
    event.preventDefault();
    if (!incident || !editForm) return;
    const updated = updateIncident(incident.id, {
      ...editForm,
      location: editForm.locationDetail.split('(')[0].trim() || incident.location,
    });
    setIncident(updated);
    setEditOpen(false);
    setActionNotice(`Incident ${incident.id} updated.`);
  };

  const handleExportCase = () => {
    if (!incident) return;
    const lines = [
      `# ${incident.id} — ${incident.title}`,
      '',
      `- **Severity:** ${incident.severity}`,
      `- **Status:** ${incident.status}`,
      `- **Classification:** ${incident.classification}`,
      `- **Date & Time:** ${incident.dateTime}`,
      `- **Location:** ${incident.locationDetail}`,
      `- **Affected Scope:** ${incident.affectedScope}`,
      `- **Incident Commander:** ${incident.commander} (${incident.responseSla})`,
      '',
      '## Summary',
      incident.summary,
      '',
      '## Incident Overview & Findings',
      incident.findings,
      '',
      `- **Source IP Observed:** ${incident.sourceIp}`,
      `- **Containment Action:** ${incident.containmentAction}`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${incident.id}-case-report.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setActionNotice(`Case report ${incident.id}-case-report.md exported.`);
  };

  const breadcrumbs = [
    { label: 'Incident Archive', to: '/incident-archive' },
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
          to="/incident-archive"
          className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-on-surface-variant hover:text-primary transition-colors duration-state-change"
        >
          <MaterialIcon name="arrow_back" className="text-[18px]" />
          <span>Back to Incident Archive</span>
        </Link>

        {incident && (
          <div className="flex items-center gap-gutter-sm">
            <Button type="button" variant="secondary" icon="share" onClick={handleExportCase}>
              Export Case
            </Button>
            <PermissionGuard permission="canLogIncident" overrideRole={activeRole}>
              <Button type="button" variant="primary" icon="edit_square" onClick={handleOpenEdit}>
                Edit Incident
              </Button>
            </PermissionGuard>
          </div>
        )}
      </div>

      {actionNotice && <StatusBanner tone="success" message={actionNotice} />}

      {!incident ? (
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

            {/* 4-Column Metadata Row */}
            <div className="pt-gutter-lg border-t border-outline-variant grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg">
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
            {/* Left 8 Columns */}
            <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
              {/* Incident Overview & Findings */}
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

              {/* Related Threat Profiles */}
              <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
                <header className="flex items-center gap-gutter-sm">
                  <MaterialIcon name="shield_lock" className="text-primary text-[20px]" />
                  <h2 className="font-title text-title-lg text-on-surface">
                    Related Threat Profiles
                  </h2>
                </header>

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
              </article>
            </div>

            {/* Right 4 Columns */}
            <div className="lg:col-span-4 flex flex-col gap-gutter-lg">
              {/* Recorded Updates & Timeline */}
              <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
                <header className="flex items-center gap-gutter-sm">
                  <MaterialIcon name="timeline" className="text-primary text-[20px]" />
                  <h2 className="font-title text-title-lg text-on-surface">
                    Recorded Updates &amp; Timeline
                  </h2>
                </header>

                <TimelineList entries={incident.timeline} />
              </article>

              {/* Related Incident Records */}
              <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
                <header>
                  <h2 className="font-title text-title-lg text-on-surface">
                    Related Incident Records
                  </h2>
                </header>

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
          onClose={() => setEditOpen(false)}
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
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
                  {INCIDENT_CLASSIFICATIONS.map((classification) => (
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
                  {INCIDENT_STATUSES.map((status) => (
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

            <div className="flex items-center justify-end gap-gutter-md pt-gutter-sm border-t border-outline-variant">
              <Button type="button" variant="secondary" onClick={() => setEditOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" icon="save">
                Save Changes
              </Button>
            </div>
          </form>
        </ModalDialog>
      )}
    </DashboardShell>
  );
}
