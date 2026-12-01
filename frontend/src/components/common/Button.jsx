import { MaterialIcon } from './MaterialIcon';

export function Button({
  variant = 'primary',
  icon,
  fullWidth = false,
  children,
  className = '',
  ...props
}) {
  const variantClasses =
    variant === 'primary'
      ? 'bg-primary text-on-primary hover:bg-primary-container focus-visible:ring-primary'
      : variant === 'danger'
        ? 'bg-error-container text-on-error-container border border-error/30 hover:bg-error-container/80 focus-visible:ring-error'
        : 'bg-surface-container-high text-on-surface border border-outline-variant hover:bg-surface-container-highest focus-visible:ring-primary';

  return (
    <button
      data-component-id={`button-${variant}`}
      data-component-type="button"
      data-component-variant={variant}
      className={`${
        fullWidth ? 'w-full' : ''
      } inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded-sm font-label text-label-lg transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-container disabled:opacity-60 disabled:cursor-not-allowed ${variantClasses} ${className}`.trim()}
      {...props}
    >
      {icon && <MaterialIcon name={icon} className="text-[18px]" />}
      <span>{children}</span>
    </button>
  );
}
