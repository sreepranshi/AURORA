const SEVERITY_BADGE_MAP = {
  Critical: 'bg-error-container text-on-error-container',
  High: 'bg-warning-container text-on-warning-container',
  Medium: 'bg-info-container text-on-info-container',
  Low: 'bg-surface-container-high text-on-surface-variant',
};

const STATUS_BADGE_MAP = {
  Active: 'bg-info-container text-on-info-container',
  Monitored: 'bg-success-container text-on-success-container',
  Contained: 'bg-info-container text-on-info-container',
  Monitoring: 'bg-warning-container text-on-warning-container',
  'Under Review': 'bg-warning-container text-on-warning-container',
  Investigating: 'bg-warning-container text-on-warning-container',
  Mitigated: 'bg-success-container text-on-success-container',
  Resolved: 'bg-success-container text-on-success-container',
  Archived: 'bg-surface-container-high border border-outline-variant text-on-surface-variant',
  Deactivated: 'bg-error-container text-on-error-container',
  'User Admin': 'bg-success-container text-on-success-container',
  Authentication: 'bg-surface-container-high text-on-surface-variant',
  Export: 'bg-info-container text-on-info-container',
};

const TONE_OVERRIDE_MAP = {
  info: 'bg-info-container text-on-info-container',
  warning: 'bg-warning-container text-on-warning-container',
  success: 'bg-success-container text-on-success-container',
  error: 'bg-error-container text-on-error-container',
  neutral: 'bg-surface-container-high text-on-surface-variant',
  primary: 'bg-primary/15 border border-primary/30 text-primary',
};

const ROLE_BADGE_MAP = {
  Admin: 'bg-primary/15 border border-primary/30 text-primary',
  Analyst: 'bg-secondary-container/40 border border-secondary/30 text-secondary',
  Viewer: 'bg-surface-container-high border border-outline-variant text-on-surface-variant',
};

export function StatusBadge({ kind = 'status', value, label, tone }) {
  const map =
    kind === 'severity'
      ? SEVERITY_BADGE_MAP
      : kind === 'role'
        ? ROLE_BADGE_MAP
        : STATUS_BADGE_MAP;
  const classes = tone
    ? TONE_OVERRIDE_MAP[tone] ?? 'bg-surface-container-high text-on-surface-variant'
    : map[value] ?? 'bg-surface-container-high text-on-surface-variant';

  return (
    <span
      className={`inline-flex px-gutter-sm py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${classes}`}
    >
      {label ?? value}
    </span>
  );
}
