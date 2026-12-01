export function PaginationFooter({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  itemCountOnPage,
  noun = 'records',
  onPageChange,
}) {
  const safePage = Math.min(currentPage, totalPages);
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = totalItems === 0 ? 0 : start + itemCountOnPage - 1;
  const pageNumbers = Array.from({ length: totalPages }, (_, index) => index + 1);

  return (
    <div className="flex flex-wrap items-center justify-between gap-gutter-md">
      <span className="font-body text-body-md text-on-surface-variant tabular-nums">
        Showing {start}–{end} of {totalItems} {noun}
      </span>

      <nav aria-label="Pagination" className="flex items-center gap-gutter-xs">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          className="px-gutter-md py-1.5 rounded-sm bg-surface-container-high border border-outline-variant font-label text-label-md text-on-surface hover:bg-surface-container-highest disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change"
        >
          Previous
        </button>

        {pageNumbers.map((page) => {
          const isCurrent = page === safePage;
          return (
            <button
              key={page}
              type="button"
              aria-current={isCurrent ? 'page' : undefined}
              onClick={() => onPageChange(page)}
              className={`min-w-8 px-2.5 py-1.5 rounded-sm font-mono text-mono-sm tabular-nums transition-colors duration-state-change ${
                isCurrent
                  ? 'bg-primary text-on-primary border border-primary font-medium'
                  : 'bg-surface-container-high border border-outline-variant text-on-surface hover:bg-surface-container-highest'
              }`}
            >
              {page}
            </button>
          );
        })}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          className="px-gutter-md py-1.5 rounded-sm bg-surface-container-high border border-outline-variant font-label text-label-md text-on-surface hover:bg-surface-container-highest disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change"
        >
          Next
        </button>
      </nav>
    </div>
  );
}
