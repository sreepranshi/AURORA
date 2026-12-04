import { MaterialIcon } from './MaterialIcon';

export function Loader({ label = 'Loading AURORA Intelligence...' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-gutter-md py-section text-on-surface-variant"
    >
      <MaterialIcon name="progress_activity" className="text-[28px] text-primary animate-spin" />
      <span className="font-mono text-mono-sm">{label}</span>
    </div>
  );
}
