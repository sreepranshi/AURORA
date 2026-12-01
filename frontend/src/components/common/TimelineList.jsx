const DOT_TONE_CLASS = {
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  error: 'bg-error',
  info: 'bg-info',
};

export function TimelineList({ entries }) {
  return (
    <ol className="relative pl-gutter-lg border-l border-outline-variant flex flex-col gap-gutter-lg ml-1.5">
      {entries.map((entry) => {
        const dotClass = DOT_TONE_CLASS[entry.tone] ?? DOT_TONE_CLASS.primary;
        return (
          <li key={`${entry.timestamp}-${entry.title}`} className="relative">
            <span
              className={`absolute -left-[25px] top-1.5 w-2.5 h-2.5 rounded-full ${dotClass} ring-4 ring-surface-container`}
              aria-hidden="true"
            />
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-mono text-mono-sm text-outline tabular-nums">
                {entry.timestamp}
              </span>
              <span className="font-title text-title-md text-on-surface">{entry.title}</span>
              <p className="font-body text-body-md text-on-surface-variant">{entry.detail}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
