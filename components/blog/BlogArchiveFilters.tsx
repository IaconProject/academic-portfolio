import Link from 'next/link';
import type { BlogArchiveResult } from '@/lib/blog/types';
import { BlogCategoryIcon } from './BlogCategoryIcon';
import { BlogSearchField } from './BlogSearchField';

function SelectField({
  name,
  label,
  allLabel,
  value,
  options,
}: {
  name: string;
  label: string;
  allLabel: string;
  value: string;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <label className="block min-w-0 flex-1 basis-52 sm:max-w-[17.5rem]">
      <span className="mb-1.5 block text-base font-bold">{label}</span>
      <select name={name} defaultValue={value} className="blog-focus-ring blog-field">
        <option value="">{allLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function BlogArchiveFilters({
  action,
  result,
}: {
  action: string;
  result: BlogArchiveResult;
}) {
  const { q, category, tag, series } = result.query;

  /** Konu değişince arama ve öteki süzgeçler korunur. */
  function topicHref(slug: string) {
    if (slug && !q && !tag && !series) return `/blog/kategori/${slug}`;
    const params = new URLSearchParams(
      Object.entries({ q, kategori: slug, etiket: tag, seri: series }).filter(
        ([, value]) => Boolean(value)
      )
    );
    return params.size ? `${action}?${params.toString()}` : '/blog/arsiv';
  }

  const hasExtraFilters = result.tags.length > 0 || result.series.length > 0;

  return (
    <div className="grid grid-cols-1 gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_22.5rem]">
      {result.categories.length ? (
        <nav aria-label="Konular" className="flex flex-wrap content-start gap-2.5">
          <Link
            href={topicHref('')}
            aria-current={category ? undefined : 'true'}
            className="blog-focus-ring blog-chip"
          >
            Bütün konular
          </Link>
          {result.categories.map((item) => (
            <Link
              key={item.id}
              href={topicHref(item.slug)}
              aria-current={item.slug === category ? 'true' : undefined}
              className="blog-focus-ring blog-chip"
            >
              <BlogCategoryIcon icon={item.icon} className="h-[1.35rem] w-[1.35rem]" />
              {item.name}
            </Link>
          ))}
        </nav>
      ) : (
        <div />
      )}

      <form action={action} role="search" className="contents">
        <div className="lg:justify-self-end lg:self-end lg:w-full">
          <BlogSearchField id="blog-archive-search" defaultValue={q} />
        </div>
        {category ? <input type="hidden" name="kategori" value={category} /> : null}
        {hasExtraFilters ? (
          <details className="group lg:col-span-2" open={Boolean(tag || series)}>
            <summary className="blog-focus-ring inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg font-bold [&::-webkit-details-marker]:hidden">
              Diğer süzgeçler
              <span className="text-2xl leading-none transition-transform group-open:rotate-45" aria-hidden="true">+</span>
            </summary>
            <div className="mt-2 flex flex-wrap items-end gap-4">
              {result.series.length ? (
                <SelectField
                  name="seri"
                  label="Seri"
                  allLabel="Bütün seriler"
                  value={series}
                  options={result.series.map((item) => ({ value: item.slug, label: item.title }))}
                />
              ) : null}
              {result.tags.length ? (
                <SelectField
                  name="etiket"
                  label="Etiket"
                  allLabel="Bütün etiketler"
                  value={tag}
                  options={result.tags.map((item) => ({ value: item.slug, label: item.name }))}
                />
              ) : null}
              <button type="submit" className="blog-focus-ring blog-button blog-button--green">
                Uygula
              </button>
            </div>
          </details>
        ) : null}
      </form>
    </div>
  );
}
