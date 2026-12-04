import { Button } from './Button';
import { MaterialIcon } from './MaterialIcon';
import { ModalDialog } from './ModalDialog';
import { StatusBanner } from './StatusBanner';

export function ConfirmDeleteDialog({
  open,
  title = 'Confirm Deletion',
  entityLabel,
  consequence = 'This action cannot be undone.',
  confirmLabel = 'Delete Permanently',
  loading = false,
  error = '',
  onConfirm,
  onClose,
}) {
  return (
    <ModalDialog
      open={open}
      titleId="confirm-delete-modal-title"
      title={title}
      subtitle="Verify destructive operation before proceeding."
      onClose={loading ? () => {} : onClose}
    >
      <div className="flex flex-col gap-gutter-lg">
        <div className="rounded-sm bg-error-container/35 border border-error/35 p-gutter-md flex items-start gap-gutter-md">
          <MaterialIcon name="warning" className="text-error text-[20px] mt-0.5 shrink-0" />
          <div className="flex flex-col gap-gutter-xs">
            <p className="font-body text-body-md text-on-surface">
              You are about to delete{' '}
              <span className="font-semibold text-error">{entityLabel}</span>.
            </p>
            <p className="font-body text-label-md text-on-surface-variant">{consequence}</p>
          </div>
        </div>

        {error && <StatusBanner tone="error" message={error} />}

        <div className="flex items-center justify-end gap-gutter-md pt-gutter-sm border-t border-outline-variant">
          <Button type="button" variant="secondary" disabled={loading} onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            icon="delete"
            disabled={loading}
            onClick={onConfirm}
          >
            {loading ? 'Deleting...' : confirmLabel}
          </Button>
        </div>
      </div>
    </ModalDialog>
  );
}
