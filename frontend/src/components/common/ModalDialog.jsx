import { useEffect, useRef } from 'react';
import { MaterialIcon } from './MaterialIcon';

export function ModalDialog({ open, titleId, title, subtitle, onClose, children }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleCancel = (event) => {
    event.preventDefault();
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          onClose();
        }
      }}
      className="m-auto w-full max-w-xl bg-surface-container border border-outline-variant rounded-md p-0 text-on-surface shadow-2xl"
    >
      <div className="px-gutter-xl py-gutter-lg border-b border-outline-variant flex items-start justify-between gap-gutter-md">
        <div>
          <h1 id={titleId} className="font-headline text-headline-md text-on-surface">
            {title}
          </h1>
          {subtitle && (
            <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
              {subtitle}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="inline-flex items-center justify-center w-8 h-8 rounded-sm text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors duration-state-change"
        >
          <MaterialIcon name="close" className="text-[19px]" />
        </button>
      </div>
      <div className="p-gutter-xl">{children}</div>
    </dialog>
  );
}
