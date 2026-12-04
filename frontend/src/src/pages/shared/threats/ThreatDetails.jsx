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
  getOrganisations,
  getOrganisationsByThreatId,
  linkOrganisationThreat,
  unlinkOrganisationThreat,
} from '../../../services/organisationService';
import {
  THREAT_CATEGORIES,
  THREAT_ENTITY_TYPES,
  THREAT_SEVERITIES,
  THREAT_STATUSES,
  deleteThreatProfile,
  getThreatProfileById,
  updateThreatProfile,
} from '../../../services/threatService';
import { formatThreatBriefMarkdown } from '../../../utils/reportFormatter';

export function ThreatDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { activeRole } = useAuth();
  const { canEditOrganisation } = usePermissions(activeRole);

  const [profile, setProfile] = useState(null);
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

  const loadThreat = useCallback(async () => {
    setLoading(true);
    setErrorNotice('');
    try {
      const [loadedProfile, linkedOrgs, allOrgs] = await Promise.all([
        getThreatProfileById(id),
        getOrganisationsByThreatId(id),
        getOrganisations(),
      ]);
      setProfile(loadedProfile);
      setLinkedOrganisations(linkedOrgs);
      setAllOrganisations(allOrgs);
    } catch (err) {
      setErrorNotice(err?.message || 'Unable to load threat profile details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setActionNotice('');
    loadThreat();
  }, [loadThreat]);

  useEffect(() => {
    document.title = profile
      ? `${profile.id} — AURORA Threat Database`
      : 'Threat Details — AURORA Threat Database';
  }, [profile]);

  const handleLinkOrganisation = async (orgId) => {
    if (!profile) return;
    setErrorNotice('');
    try {
      await linkOrganisationThreat(orgId, profile.id);
      setLinkedOrganisations(await getOrganisationsByThreatId(profile.id));
      setActionNotice(`Linked ${profile.id} to organisation ${orgId}.`);
    } catch (err) {
      setErrorNotice(err?.message || 'Unable to link organisation.');
    }
  };

  const handleUnlinkOrganisation = async (orgId) => {
    if (!profile) return;
    setErrorNotice('');
    try {
      await unlinkOrganisationThreat(orgId, profile.id);
      setLinkedOrganisations(await getOrganisationsByThreatId(profile.id));
      setActionNotice(`Unlinked ${profile.id} from organisation ${orgId}.`);
    } catch (err) {
      setErrorNotice(err?.message || 'Unable to unlink organisation.');
    }
  };

  const handleOpenEdit = () => {
    if (!profile) return;
    setEditError('');
    setEditForm({
      name: profile.name,
      entityType: profile.entityType ?? THREAT_ENTITY_TYPES[0],
      category: profile.category,
      classification: profile.classification,
      severity: profile.severity,
      status: profile.status,
      confidenceIndex: profile.confidenceIndex,
      tlp: profile.tlp,
      mitreAttack: profile.mitreAttack,
      vector: profile.vector,
      indicators: profile.indicators,
      summary: profile.summary,
      operationalMechanics: profile.operationalMechanics,
    });
    setEditOpen(true);
  };

  const handleEditSubmit = async (event) => {
    event.preventDefault();
    if (!profile || !editForm) return;

    setSaving(true);
    setEditError('');
    try {
      const updated = await updateThreatProfile(profile.id, {
        ...editForm,
        confidenceIndex: Number(editForm.confidenceIndex) || profile.confidenceIndex,
      });
      setProfile(updated);
      setEditOpen(false);
      setActionNotice(`Profile ${profile.id} updated.`);
    } catch (err) {
      setEditError(err?.message || 'Unable to update threat profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportBrief = () => {
    if (!profile) return;
    downloadTextFile(`${profile.id}-brief.md`, formatThreatBriefMarkdown(profile));
    logExportEvent({
      action: `Exported Markdown intelligence brief (${profile.id}-brief.md)`,
      recordRef: profile.id,
      recordRoute: `/threat-profiles/${profile.id}`,
    });
    setActionNotice(`Intelligence brief ${profile.id}-brief.md exported.`);
  };

  const handleConfirmDelete = async () => {
    if (!profile) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteThreatProfile(profile.id);
      setDeleteOpen(false);
      navigate(ROUTES.THREAT_PROFILES, { replace: true });
    } catch (err) {
      setDeleteError(err?.message || 'Unable to delete threat profile.');
    } finally {
      setDeleting(false);
    }
  };

  const breadcrumbs = [
    { label: 'Threat Profiles', to: ROUTES.THREAT_PROFILES },
    { label: profile ? profile.id : id ?? 'Details', mono: true },
  ];

  const statusBadgeLabel =
    profile?.status === 'Active' ? 'Active Monitoring' : profile?.status ?? '';

  return (
    <DashboardShell
      pageTitle={profile ? profile.id : 'Threat Details'}
      breadcrumbs={breadcrumbs}
      activeRole={activeRole}
    >
      {/* Top Back Link & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <Link
          to={ROUTES.THREAT_PROFILES}
          className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-on-surface-variant hover:text-primary transition-colors duration-state-change"
        >
          <MaterialIcon name="arrow_back" className="text-[18px]" />
          <span>Back to Threat Profiles</span>
        </Link>

        {profile && (
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <Button type="button" variant="secondary" icon="download" onClick={handleExportBrief}>
              Export Brief
            </Button>
            <PermissionGuard permission="canDeleteThreat" overrideRole={activeRole}>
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
            <PermissionGuard permission="canCreateThreat" overrideRole={activeRole}>
              <Button type="button" variant="primary" icon="edit_square" onClick={handleOpenEdit}>
                Edit Profile
              </Button>
            </PermissionGuard>
          </div>
        )}
      </div>

      {actionNotice && <StatusBanner tone="success" message={actionNotice} />}
      {errorNotice && <StatusBanner tone="error" message={errorNotice} />}

      {loading ? (
        <Loader label="Loading Threat Profile Intelligence..." />
      ) : !profile ? (
        <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl">
          <h1 className="font-headline text-headline-md text-on-surface">
            Threat Profile Not Found
          </h1>
          <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
            No threat record matched identifier <span className="font-mono text-primary">{id}</span>.
          </p>
        </section>
      ) : (
        <>
          {/* Hero Summary Card */}
          <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-gutter-lg">
              <div className="flex flex-col gap-gutter-sm max-w-3xl">
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <span className="inline-flex px-gutter-sm py-0.5 rounded-sm bg-surface-container-lowest border border-outline-variant font-mono text-mono-sm text-primary tabular-nums">
                    {profile.id}
                  </span>
                  <StatusBadge
                    kind="severity"
                    value={profile.severity}
                    label={`${profile.severity} Severity`}
                  />
                  <span className="inline-flex px-gutter-sm py-0.5 rounded-full bg-info-container text-on-info-container font-label text-label-sm">
                    {statusBadgeLabel}
                  </span>
                </div>

                <h1 className="font-headline text-headline-lg text-on-surface">{profile.name}</h1>
                <p className="font-body text-body-md text-on-surface-variant">{profile.summary}</p>
              </div>

              {/* Confidence Index Box */}
              <div className="w-full sm:w-56 shrink-0 bg-surface-container-low border border-outline-variant rounded-sm p-gutter-md flex items-center justify-between gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface-variant">
                    Confidence Index
                  </span>
                  <span className="font-headline text-headline-lg text-primary tabular-nums leading-none">
                    {profile.confidenceIndex}%
                  </span>
                  <span className="font-mono text-mono-sm text-warning uppercase">
                    {profile.tlp}
                  </span>
                </div>
                <div className="w-10 h-10 rounded-full bg-primary/10 border border-primary/40 flex items-center justify-center shrink-0">
                  <MaterialIcon name="radar" className="text-primary text-[20px]" />
                </div>
              </div>
            </div>

            {/* 5-Column Metadata Row */}
            <div className="pt-gutter-lg border-t border-outline-variant grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-outline">Entity Type</span>
                <span className="font-label text-label-lg text-on-surface">
                  {profile.entityType}
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-outline">Classification</span>
                <span className="font-label text-label-lg text-on-surface">
                  {profile.classification}
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-outline">MITRE ATT&amp;CK</span>
                <span className="font-mono text-mono-md text-on-surface">
                  {profile.mitreAttack}
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-outline">First Observed</span>
                <span className="font-mono text-mono-md text-on-surface tabular-nums">
                  {profile.firstObserved}
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-outline">Lead Analyst</span>
                <span className="font-label text-label-lg text-on-surface">
                  {profile.leadAnalyst}
                </span>
              </div>
            </div>
          </section>

          {/* Main 2-Column Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
            {/* Left 8 Columns */}
            <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
              <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
                <header className="flex items-center gap-gutter-sm">
                  <MaterialIcon name="description" className="text-primary text-[20px]" />
                  <h2 className="font-title text-title-lg text-on-surface">
                    Threat Description &amp; Operational Mechanics
                  </h2>
                </header>

                <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
                  {profile.operationalMechanics}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                  <div className="bg-surface-container-low border border-outline-variant rounded-sm p-gutter-md flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-outline">
                      Primary Delivery Vector
                    </span>
                    <span className="font-body text-body-md text-on-surface">
                      {profile.vector}
                    </span>
                  </div>
                  <div className="bg-surface-container-low border border-outline-variant rounded-sm p-gutter-md flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-outline">
                      Observed Indicators
                    </span>
                    <span className="font-mono text-mono-sm text-on-surface break-all">
                      {profile.indicators}
                    </span>
                  </div>
                </div>
              </article>

              <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
                <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <MaterialIcon name="verified_user" className="text-primary text-[20px]" />
                    <h2 className="font-title text-title-lg text-on-surface">
                      Defensive Assessment &amp; Protective Controls
                    </h2>
                  </div>
                  <span className="font-mono text-mono-sm text-primary">
                    {profile.controls.length} Controls Recommended
                  </span>
                </header>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
                  {profile.controls.map((control) => (
                    <div
                      key={control.code}
                      className="bg-surface-container-low border border-outline-variant rounded-sm p-gutter-md flex flex-col gap-gutter-xs"
                    >
                      <span className="font-mono text-mono-sm text-primary">{control.code}</span>
                      <h3 className="font-title text-title-md text-on-surface">{control.title}</h3>
                      <p className="font-body text-body-md text-on-surface-variant">
                        {control.description}
                      </p>
                    </div>
                  ))}
                </div>
              </article>

              <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
                <header className="flex items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <MaterialIcon name="hub" className="text-primary text-[20px]" />
                    <h2 className="font-title text-title-lg text-on-surface">
                      Related Incident Records
                    </h2>
                  </div>
                  <Link
                    to={ROUTES.INCIDENT_ARCHIVE}
                    className="font-label text-label-md text-primary hover:underline"
                  >
                    Open Archive
                  </Link>
                </header>

                {profile.relatedIncidents.length === 0 ? (
                  <div className="bg-surface-container-low border border-outline-variant rounded-sm p-gutter-md font-body text-body-md text-on-surface-variant">
                    No incident records are currently linked to this threat profile.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                    {profile.relatedIncidents.map((inc) => (
                      <Link
                        key={inc.id}
                        to={`/incident-archive/${inc.id}`}
                        className="bg-surface-container-low border border-outline-variant rounded-sm p-gutter-md hover:bg-surface-container-high transition-colors duration-state-change flex flex-col gap-gutter-xs"
                      >
                        <div className="flex items-center justify-between gap-gutter-sm">
                          <span className="font-mono text-mono-sm text-primary tabular-nums">
                            {inc.id}
                          </span>
                          <StatusBadge kind="severity" value={inc.severity} />
                        </div>
                        <span className="font-title text-title-md text-on-surface">{inc.title}</span>
                        <span className="font-mono text-mono-sm text-outline">{inc.meta}</span>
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

            {/* Right 4 Columns */}
            <div className="lg:col-span-4 flex flex-col gap-gutter-lg">
              <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
                <header className="flex items-center gap-gutter-sm">
                  <MaterialIcon name="timeline" className="text-primary text-[20px]" />
                  <h2 className="font-title text-title-lg text-on-surface">
                    Intelligence Timeline
                  </h2>
                </header>

                <TimelineList entries={profile.timeline} />
              </article>

              <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
                <header>
                  <h2 className="font-title text-title-lg text-on-surface">
                    Related Threat Profiles
                  </h2>
                </header>

                {profile.relatedThreats.length === 0 ? (
                  <p className="font-body text-body-md text-on-surface-variant">
                    No related threat profiles linked.
                  </p>
                ) : (
                  <div className="flex flex-col gap-gutter-sm">
                    {profile.relatedThreats.map((rel) => (
                      <Link
                        key={rel.id}
                        to={`/threat-profiles/${rel.id}`}
                        className="bg-surface-container-low border border-outline-variant rounded-sm p-gutter-md hover:bg-surface-container-high transition-colors duration-state-change flex items-center justify-between gap-gutter-sm"
                      >
                        <div className="flex flex-col gap-gutter-xs min-w-0">
                          <span className="font-mono text-mono-sm text-primary tabular-nums">
                            {rel.id}
                          </span>
                          <span className="font-title text-title-md text-on-surface truncate">
                            {rel.name}
                          </span>
                        </div>
                        <MaterialIcon
                          name="chevron_right"
                          className="text-on-surface-variant text-[18px] shrink-0"
                        />
                      </Link>
                    ))}
                  </div>
                )}
              </article>
            </div>
          </div>
        </>
      )}

      {/* Edit Profile Modal */}
      {editForm && (
        <ModalDialog
          open={editOpen}
          titleId="edit-threat-modal-title"
          title={`Edit ${profile?.id ?? 'Threat Profile'}`}
          subtitle="Update classification, severity, status, or operational mechanics."
          onClose={() => !saving && setEditOpen(false)}
        >
          <form onSubmit={handleEditSubmit} className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">Threat Name</span>
              <input
                type="text"
                required
                autoFocus
                value={editForm.name}
                onChange={(e) => setEditForm((prev) => ({ ...prev, name: e.target.value }))}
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
                  value={editForm.category}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, category: e.target.value }))}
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
                <span className="font-label text-label-md text-on-surface-variant">Severity</span>
                <select
                  value={editForm.severity}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, severity: e.target.value }))}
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
                  value={editForm.status}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, status: e.target.value }))}
                  className="appearance-none w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-gutter-md pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                >
                  {[...THREAT_STATUSES, 'Investigating'].map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">
                  MITRE ATT&amp;CK
                </span>
                <input
                  type="text"
                  value={editForm.mitreAttack}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, mitreAttack: e.target.value }))
                  }
                  className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-mono text-mono-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">
                  Confidence Index (%)
                </span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={editForm.confidenceIndex}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, confidenceIndex: e.target.value }))
                  }
                  className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-mono text-mono-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">
                Primary Delivery Vector
              </span>
              <input
                type="text"
                value={editForm.vector}
                onChange={(e) => setEditForm((prev) => ({ ...prev, vector: e.target.value }))}
                className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">
                Observed Indicators
              </span>
              <input
                type="text"
                value={editForm.indicators}
                onChange={(e) => setEditForm((prev) => ({ ...prev, indicators: e.target.value }))}
                className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-mono text-mono-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">
                Operational Mechanics
              </span>
              <textarea
                rows={3}
                value={editForm.operationalMechanics}
                onChange={(e) =>
                  setEditForm((prev) => ({ ...prev, operationalMechanics: e.target.value }))
                }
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
        title="Delete Threat Profile"
        entityLabel={profile ? `${profile.name} (${profile.id})` : ''}
        consequence="Deleting this threat profile permanently removes it from the AURORA Threat Profiles database."
        confirmLabel="Delete Threat"
        loading={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
        onClose={() => !deleting && setDeleteOpen(false)}
      />
    </DashboardShell>
  );
}
