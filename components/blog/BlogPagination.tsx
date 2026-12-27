import Link from 'next/link';

function pageHref(
  pathname: string,
  page: number,
  query: Record<string, string>
) {
  const params = new URLSearchParams(
    Object.entries(query).filter(([, value]) => Boolean(value))
  );
  if (page > 1) params.set('sayfa', String(page));
  return `${pathname}${params.size ? `?${params.toString()}` : ''}`;
}

const PAGE_CLASS = 'blog-focus-ring blog-chip min-w-[2.875rem] justify-center';

export function BlogPagination({
  pathname,
  page,
  totalPages,
  query,
}: {
  pathname: string;
  page: number;
  totalPages: number;
  query: Record<string, string>;
}) {
  if (totalPages <= 1) return null;
  const visiblePages = Array.from(
    new Set([1, page - 1, page, page + 1, totalPages])
  ).filter((value) => value >= 1 && value <= totalPages);

  return (
    <nav className="mt-8 flex flex-wrap items-center justify-center gap-2" aria-label="Sayfalar">
      {page > 1 ? (
        <Link href={pageHref(pathname, page - 1, query)} rel="prev" className={PAGE_CLASS}>
          Önceki
        </Link>
      ) : null}
      {visiblePages.map((value, index) => {
        const previous = visiblePages[index - 1];
        return (
          <span key={value} className="contents">
            {previous && value - previous > 1 ? (
              <span className="px-1 text-blog-muted" aria-hidden="true">…</span>
            ) : null}
            <Link
              href={pageHref(pathname, value, query)}
              aria-current={value === page ? 'page' : undefined}
              aria-label={`${value}. sayfa`}
              className={`${PAGE_CLASS} aria-[current=page]:bg-blog-green aria-[current=page]:text-blog-on-green`}
            >
              {value}
            </Link>
          </span>
        );
      })}
      {page < totalPages ? (
        <Link href={pageHref(pathname, page + 1, query)} rel="next" className={PAGE_CLASS}>
          Sonraki
        </Link>
      ) : null}
    </nav>
  );
}
