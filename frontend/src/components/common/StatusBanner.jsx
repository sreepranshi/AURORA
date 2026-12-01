import { MaterialIcon } from './MaterialIcon';

const TONE_MAP = {
  success: {
    container: 'bg-success-container border-success/30 text-on-success-container',
    defaultIcon: 'verified_user',
  },
  error: {
    container: 'bg-error-container border-error/30 text-on-error-container',
    defaultIcon: 'error',
  },
  info: {
    container: 'bg-info-container border-info/30 text-on-info-container',
    defaultIcon: 'info',
  },
  warning: {
    container: 'bg-warning-container border-warning/30 text-on-warning-container',
    defaultIcon: 'warning',
  },
};

export function StatusBanner({ tone = 'success', icon, message }) {
  const style = TONE_MAP[tone] ?? TONE_MAP.info;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-sm border px-gutter-md py-gutter-sm flex items-center gap-gutter-sm ${style.container}`}
    >
      <MaterialIcon name={icon ?? style.defaultIcon} className="text-[18px] shrink-0" />
      <span className="font-body text-body-md">{message}</span>
    </div>
  );
}
