export function DataTable({
  title,
  headerAction,
  columns,
  rows,
  rowKey = 'id',
  emptyMessage = 'No matching intelligence records found.',
  onRowClick,
  footer,
}) {
  return (
    <div className="bg-surface-container border border-outline-variant rounded-md overflow-hidden flex flex-col">
      {(title || headerAction) && (
        <div className="px-gutter-xl py-gutter-lg border-b border-outline-variant flex items-center justify-between gap-gutter-md">
          {title && <h2 className="font-title text-title-lg text-on-surface">{title}</h2>}
          {headerAction}
        </div>
      )}

      <div
        tabIndex={0}
        role="region"
        aria-label={title ?? 'Data table'}
        className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
      >
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-surface-container-low border-b border-outline-variant text-on-surface-variant">
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={`px-gutter-lg py-gutter-md font-label text-label-md uppercase whitespace-nowrap ${
                    col.align === 'right' ? 'text-right' : ''
                  } ${col.headerClassName ?? ''}`.trim()}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-gutter-lg py-gutter-xl text-center font-body text-body-md text-on-surface-variant"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={row[rowKey]}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`hover:bg-surface-container-high transition-colors duration-state-change ${
                    onRowClick ? 'cursor-pointer' : ''
                  }`}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-gutter-lg py-gutter-md ${
                        col.align === 'right' ? 'text-right' : ''
                      } ${col.cellClassName ?? ''}`.trim()}
                    >
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {footer && (
        <div className="px-gutter-xl py-gutter-md border-t border-outline-variant">
          {footer}
        </div>
      )}
    </div>
  );
}
