import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PermissionGuard } from '../../../components/access/PermissionGuard';
import { Button } from '../../../components/common/Button';
import { Loader } from '../../../components/common/Loader';
import { MaterialIcon } from '../../../components/common/MaterialIcon';
import { ModalDialog } from '../../../components/common/ModalDialog';
import { StatusBanner } from '../../../components/common/StatusBanner';
import { DashboardShell } from '../../../components/layout/DashboardShell';
import { ROUTES, getOrganisationDetailsRoute } from '../../../config/routes';
import { useAuth } from '../../../context/AuthContext';
import { logExportEvent } from '../../../services/activityLogService';
import { sendOrganisationReportEmail } from '../../../services/emailService';
import { downloadTextFile, exportReportAsPrintPdf } from '../../../services/exportService';
import { getOrganisationById } from '../../../services/organisationService';
import { formatOrganisationReportMarkdown } from '../../../utils/reportFormatter';

const DONUT_RADIUS = 50;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

const FINDING_TONE = {
  error: 'text-error',
  warning: 'text-warning',
  success: 'text-success',
};

export function OrganisationReport() {
  const { id } = useParams();
  const { activeRole } = useAuth();

  const [org, setOrg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [hoveredMonth, setHoveredMonth] = useState(null);
  const [actionNotice, setActionNotice] = useState('');
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailForm, setEmailForm] = useState({
    recipientEmail: '',
    subject: '',
    message: '',
  });
  const [emailError, setEmailError] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);

  const loadOrg = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const loaded = await getOrganisationById(id);
      setOrg(loaded);
      if (loaded) {
        setEmailForm({
          recipientEmail: loaded.contactEmail ?? '',
          subject: `AURORA Intelligence Report — ${loaded.name} (${loaded.id})`,
          message: `Attached summary for ${loaded.name}: Risk Assessment ${loaded.riskScore}/100 (${loaded.riskLevel}), ${loaded.threatCount} active threats, ${loaded.incidentCount} incidents.`,
        });
      }
    } catch (err) {
      setLoadError(err?.message || 'Unable to load organisation report.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setActionNotice('');
    loadOrg();
  }, [loadOrg]);

  useEffect(() => {
    document.title = org
      ? `Intelligence Report — ${org.name}`
      : 'Organisation Report — AURORA Threat Database';
  }, [org]);

  const donutSegments = useMemo(() => {
    if (!org) return [];
    const total = org.severityBreakdown.reduce((sum, s) => sum + s.count, 0) || 1;
    let offset = 0;
    return org.severityBreakdown.map((item) => {
      const len = (item.count / total) * DONUT_CIRCUMFERENCE;
      const seg = {
        ...item,
        dashArray: `${len} ${DONUT_CIRCUMFERENCE - len}`,
        dashOffset: -offset,
      };
      offset += len;
      return seg;
    });
  }, [org]);

  const trendPoints = useMemo(() => {
    if (!org) return [];
    const maxVal = Math.max(...org.incidentTrend.map((p) => p.count), 5);
    return org.incidentTrend.map((pt, idx) => {
      const x = 44 + idx * 96;
      const y = 148 - (pt.count / maxVal) * 108;
      return { ...pt, x, y };
    });
  }, [org]);

  const handleDownloadReport = () => {
    if (!org) return;
    const markdown = formatOrganisationReportMarkdown(org);
    downloadTextFile(`${org.id}-intelligence-report.md`, markdown);
    logExportEvent({
      action: `Downloaded Markdown intelligence report (${org.id}-intelligence-report.md)`,
      recordRef: org.id,
      recordRoute: `/organisations/${org.id}/report`,
    });
    setActionNotice(`Report ${org.id}-intelligence-report.md downloaded.`);
  };

  const handleExportPdf = () => {
    exportReportAsPrintPdf();
    if (org) {
      logExportEvent({
        action: `Initiated PDF intelligence report print (${org.id})`,
        recordRef: org.id,
        recordRoute: `/organisations/${org.id}/report`,
      });
    }
    setActionNotice('Print / Save as PDF dialog opened.');
  };

  const handleSendEmail = async (event) => {
    event.preventDefault();
    if (!org) return;

    setSendingEmail(true);
    setEmailError('');
    try {
      const result = await sendOrganisationReportEmail({
        organisationId: org.id,
        recipientEmail: emailForm.recipientEmail,
        subject: emailForm.subject,
        message: emailForm.message,
      });

      if (!result.ok) {
        setEmailError(result.error);
        return;
      }

      setEmailError('');
      setEmailModalOpen(false);
      setActionNotice(
        `Intelligence report queued for ${result.record.recipient_email} (status: ${result.record.delivery_status}).`
      );
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <DashboardShell
      pageTitle="Intelligence Report"
      breadcrumbs={[
        { label: 'Organisations', to: ROUTES.ORGANISATIONS },
        { label: org?.id ?? id, to: getOrganisationDetailsRoute(id), mono: true },
        { label: 'Intelligence Report' },
      ]}
      activeRole={activeRole}
    >
      <Link
        to={getOrganisationDetailsRoute(id)}
        className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-sm bg-surface-container border border-outline-variant font-label text-label-md text-on-surface-variant hover:text-primary hover:border-primary/40 transition-colors duration-state-change w-fit"
      >
        <MaterialIcon name="arrow_back" className="text-[17px]" />
        <span>{org?.name ?? 'Back to Organisation'}</span>
      </Link>

      {loadError && <StatusBanner tone="error" message={loadError} />}

      {loading ? (
        <Loader label="Generating Intelligence Report..." />
      ) : !org ? (
        <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl">
          <h1 className="font-headline text-headline-md text-on-surface">
            Organisation Report Unavailable
          </h1>
          <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
            No organisation record matched identifier{' '}
            <span className="font-mono text-primary">{id}</span>.
          </p>
        </section>
      ) : (
        <>
          {/* Report Header & Export / Email Actions */}
          <div className="flex flex-wrap items-center justify-between gap-gutter-lg">
            <div>
              <span className="font-mono text-mono-sm text-primary">
                {org.reportId} · {org.reportDate}
              </span>
              <h1 className="font-headline text-headline-lg text-on-surface">
                Intelligence Report — {org.name}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-sm">
              <PermissionGuard permission="canEmailOrganisationReport" overrideRole={activeRole}>
                <Button
                  type="button"
                  variant="secondary"
                  icon="mail"
                  onClick={() => {
                    setEmailError('');
                    setEmailModalOpen(true);
                  }}
                >
                  Email Report
                </Button>
              </PermissionGuard>
              <Button type="button" variant="secondary" icon="picture_as_pdf" onClick={handleExportPdf}>
                Export PDF
              </Button>
              <Button type="button" variant="primary" icon="download" onClick={handleDownloadReport}>
                Download Report
              </Button>
            </div>
          </div>

          {actionNotice && <StatusBanner tone="success" message={actionNotice} />}

          {/* 4 KPI Cards Row */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-lg items-stretch">
            <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-on-surface-variant">
                Risk Assessment
              </span>
              <span className="font-headline text-headline-lg text-error tabular-nums">
                {org.riskScore} / 100
              </span>
              <span className="font-label text-label-md text-error">
                {org.riskLevel} Exposure Tier
              </span>
            </article>

            <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-on-surface-variant">
                Active Threat Profiles
              </span>
              <span className="font-headline text-headline-lg text-primary tabular-nums">
                {org.threatCount}
              </span>
              <span className="font-label text-label-md text-on-surface-variant">
                {org.severityBreakdown.slice(0, 2).map((s) => `${s.count} ${s.label}`).join(' · ')}
              </span>
            </article>

            <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-on-surface-variant">
                Incidents (90d)
              </span>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {org.incidentCount}
              </span>
              <span className="font-label text-label-md text-success tabular-nums">
                {org.mitigatedIncidents} mitigated · {org.activeInvestigations} active
              </span>
            </article>

            <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-on-surface-variant">
                Containment Compliance
              </span>
              <span className="font-headline text-headline-lg text-success tabular-nums">
                {org.mitigationSla}
              </span>
              <span className="font-label text-label-md text-on-surface-variant">
                Within 4h SLA target
              </span>
            </article>
          </section>

          {/* Charts Row */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
            {/* Threat Severity Breakdown Donut (6 cols) */}
            <article className="lg:col-span-6 bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-lg">
              <header>
                <h2 className="font-title text-title-lg text-on-surface">
                  Threat Severity Breakdown
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  {org.threatCount} correlated profiles for {org.id}
                </p>
              </header>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-gutter-xl">
                <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
                  <svg
                    viewBox="0 0 136 136"
                    className="w-full h-full -rotate-90"
                    role="img"
                    aria-label="Threat severity breakdown"
                  >
                    <circle
                      cx="68"
                      cy="68"
                      r={DONUT_RADIUS}
                      fill="none"
                      stroke="#1F2C31"
                      strokeWidth="16"
                    />
                    {donutSegments.map((seg) => (
                      <circle
                        key={seg.label}
                        cx="68"
                        cy="68"
                        r={DONUT_RADIUS}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="16"
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                      />
                    ))}
                  </svg>
                  <span className="absolute font-headline text-headline-md text-on-surface tabular-nums">
                    {org.threatCount}
                  </span>
                </div>

                <ul className="flex flex-col gap-gutter-sm min-w-[180px]">
                  {org.severityBreakdown.map((item) => (
                    <li
                      key={item.label}
                      className="flex items-center justify-between gap-gutter-lg font-body text-body-md"
                    >
                      <span className="inline-flex items-center gap-gutter-sm text-on-surface">
                        <span className={`w-2.5 h-2.5 rounded-full ${item.dotClass}`} />
                        {item.label}
                      </span>
                      <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                        {item.count} ({item.percent})
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>

            {/* Incident Trend Line Chart (6 cols) */}
            <article className="lg:col-span-6 bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col justify-between gap-gutter-lg">
              <header className="flex flex-wrap items-start justify-between gap-gutter-sm">
                <div>
                  <h2 className="font-title text-title-lg text-on-surface">
                    Incident Trend (Q3–Q4 2026)
                  </h2>
                  <p className="font-body text-body-md text-on-surface-variant">
                    Monthly incident volume for {org.name}
                  </p>
                </div>
                {hoveredMonth && (
                  <span className="font-mono text-mono-sm text-primary bg-surface-container-high border border-outline-variant rounded-sm px-gutter-sm py-0.5 tabular-nums">
                    {hoveredMonth.month}: {hoveredMonth.count} incidents
                  </span>
                )}
              </header>

              <div className="w-full h-48">
                <svg
                  viewBox="0 0 560 175"
                  className="w-full h-full"
                  role="img"
                  aria-label="Organisation monthly incident trend"
                  onMouseLeave={() => setHoveredMonth(null)}
                >
                  <g stroke="#3C4948" strokeWidth="0.75" strokeDasharray="3 3">
                    <line x1="36" y1="40" x2="536" y2="40" />
                    <line x1="36" y1="76" x2="536" y2="76" />
                    <line x1="36" y1="112" x2="536" y2="112" />
                    <line x1="36" y1="148" x2="536" y2="148" />
                  </g>
                  <polyline
                    points={trendPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="none"
                    stroke="#5FF3EC"
                    strokeWidth="2.25"
                    strokeLinejoin="round"
                  />
                  {trendPoints.map((pt) => (
                    <g
                      key={pt.month}
                      onMouseEnter={() => setHoveredMonth(pt)}
                      className="cursor-pointer"
                    >
                      <circle cx={pt.x} cy={pt.y} r="10" fill="transparent" />
                      <circle cx={pt.x} cy={pt.y} r="3.5" fill="#5FF3EC" />
                      <text
                        x={pt.x}
                        y="168"
                        textAnchor="middle"
                        fill="#859492"
                        fontSize="11"
                        fontFamily="Red Hat Mono, monospace"
                      >
                        {pt.month}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>
            </article>
          </section>

          {/* Key Analytical Findings */}
          <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
            <h2 className="font-title text-title-lg text-on-surface">Key Analytical Findings</h2>
            <ul className="flex flex-col gap-gutter-md">
              {org.reportFindings.map((finding) => (
                <li key={finding.title} className="flex items-start gap-gutter-sm">
                  <MaterialIcon
                    name={finding.icon}
                    className={`${FINDING_TONE[finding.tone] ?? 'text-primary'} text-[18px] mt-0.5 shrink-0`}
                  />
                  <p className="font-body text-body-md text-on-surface-variant">
                    <span className="font-semibold text-on-surface">{finding.title}:</span>{' '}
                    {finding.description}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {/* Email Report Modal */}
      {org && (
        <ModalDialog
          open={emailModalOpen}
          titleId="email-report-modal-title"
          title={`Email Report · ${org.id}`}
          subtitle="Send the organisation-specific intelligence briefing to designated security contacts."
          onClose={() => !sendingEmail && setEmailModalOpen(false)}
        >
          <form onSubmit={handleSendEmail} className="flex flex-col gap-gutter-lg">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">
                Recipient Email
              </span>
              <input
                type="email"
                required
                autoFocus
                value={emailForm.recipientEmail}
                onChange={(e) =>
                  setEmailForm((prev) => ({ ...prev, recipientEmail: e.target.value }))
                }
                placeholder="soc@organisation.org"
                className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">Subject</span>
              <input
                type="text"
                required
                value={emailForm.subject}
                onChange={(e) => setEmailForm((prev) => ({ ...prev, subject: e.target.value }))}
                className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">
                Executive Cover Note
              </span>
              <textarea
                rows={3}
                value={emailForm.message}
                onChange={(e) => setEmailForm((prev) => ({ ...prev, message: e.target.value }))}
                className="w-full rounded-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            {emailError && <StatusBanner tone="error" message={emailError} />}

            <div className="flex items-center justify-end gap-gutter-md pt-gutter-sm border-t border-outline-variant">
              <Button
                type="button"
                variant="secondary"
                disabled={sendingEmail}
                onClick={() => setEmailModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" icon="send" disabled={sendingEmail}>
                {sendingEmail ? 'Sending...' : 'Send Report'}
              </Button>
            </div>
          </form>
        </ModalDialog>
      )}
    </DashboardShell>
  );
}
