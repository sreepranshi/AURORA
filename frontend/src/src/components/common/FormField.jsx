import { useState } from 'react';
import { MaterialIcon } from './MaterialIcon';

export function FormInputField({
  label,
  icon,
  variant = 'text',
  monospace = false,
  className = '',
  ...props
}) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = variant === 'password';
  const inputType = isPassword ? (showPassword ? 'text' : 'password') : 'text';

  return (
    <label
      data-component-id={`input-field-${variant}`}
      data-component-type="input-field"
      data-component-variant={variant}
      className="flex flex-col gap-gutter-xs"
    >
      <span className="font-label text-label-md text-on-surface-variant">{label}</span>
      <div className="relative flex items-center">
        <MaterialIcon
          name={icon}
          className="text-outline text-[18px] absolute left-3 pointer-events-none"
        />
        <input
          type={inputType}
          className={`w-full rounded-sm bg-surface-container-lowest border border-outline-variant pl-10 ${
            isPassword ? 'pr-10' : 'pr-gutter-md'
          } py-gutter-sm ${
            monospace ? 'font-mono text-mono-md' : 'font-body text-body-md'
          } text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors duration-state-change ${className}`.trim()}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            className="absolute right-2.5 inline-flex items-center justify-center w-7 h-7 rounded-sm text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <MaterialIcon
              name={showPassword ? 'visibility_off' : 'visibility'}
              className="text-[18px]"
            />
          </button>
        )}
      </div>
    </label>
  );
}

export function FormSelectField({
  label,
  icon,
  options,
  className = '',
  ...props
}) {
  return (
    <label
      data-component-id="input-field-select"
      data-component-type="input-field"
      data-component-variant="select"
      className="flex flex-col gap-gutter-xs"
    >
      <span className="font-label text-label-md text-on-surface-variant">{label}</span>
      <div className="relative flex items-center">
        <MaterialIcon
          name={icon}
          className="text-outline text-[18px] absolute left-3 pointer-events-none"
        />
        <select
          className={`w-full appearance-none rounded-sm bg-surface-container-lowest border border-outline-variant pl-10 pr-10 py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-colors duration-state-change ${className}`.trim()}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    </label>
  );
}
