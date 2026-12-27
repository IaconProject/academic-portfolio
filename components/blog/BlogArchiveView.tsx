import Link from 'next/link';
import { formatBlogDate } from '@/lib/blog/format';
import { listIllustrations } from '@/lib/blog/illustrations';
import type { BlogArchiveResult, BlogPostSummary } from '@/lib/blog/types';
import { BlogArchiveFilters } from './BlogArchiveFilters';
import { BlogCover } from './BlogCover';
import { BlogNewsletterCard } from './BlogNewsletterCard';
import { BlogPageHead, BlogPageTitle } from './BlogPageHead';
import { BlogPagination } from './BlogPagination';
import { BlogPostGrid, CARD_LINK_CLASS } from './BlogPostCard';
import { BlogSectionHeading } from './BlogSectionHeading';
import { BlogTopicList } from './BlogTopicList';

function SeriesPostList({
  posts,
  offset,
}: {
  posts: BlogPostSummary[];
  offset: number;
}) {
  const illustrations = listIllustrations(posts);
  return (
    <ol start={offset + 1} className="flex flex-col gap-3.5">
      {posts.map((post, index) => (
        <li key={post.id}>
          <article className="blog-panel relative flex items-center gap-3.5 p-3.5 sm:gap-[1.375rem]">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blog-green text-lg font-bold text-blog-on-green sm:h-[3.25rem] sm:w-[3.25rem] sm:text-[1.375rem]">
              {offset + index + 1}
            </span>
            <BlogCover
              src={post.coverImageUrl}
              alt=""
              illustration={illustrations[index]}
              sizes="170px"
              className="hidden h-28 w-[10.5rem] shrink-0 rounded-lg sm:block"
            />
            <div className="min-w-0 flex-1">
              <h2 lang={post.locale} className="blog-article-title text-[1.1875rem] leading-[1.27] sm:text-[1.4375rem] sm:leading-[1.25]">
                <Link href={`/blog/${post.slug}`} className={CARD_LINK_CLASS}>
                  {post.title}
                </Link>
              </h2>
              {post.excerpt ? (
                <p className="mt-1.5 line-clamp-2 text-base leading-[1.45] text-blog-muted">
                  {post.excerpt}
                </p>
              ) : null}
              <p className="mt-1.5 text-base font-semibold text-blog-muted">
                {post.publishedAt ? (
                  <>
                    <time dateTime={post.publishedAt}>{formatBlogDate(post.publishedAt)}</time>,{' '}
                  </>
                ) : null}
                {post.readingMinutes} dk
              </p>
            </div>
          </article>
        </li>
      ))}
    </ol>
  );
}

/** Arşiv, arama, konu, etiket ve seri sayfalarının ortak gövdesi. */
export function BlogArchiveView({
  result,
  pathname,
  variant,
  title,
  description,
  parent,
  cover,
  illustration,
  newsletter,
}: {
  result: BlogArchiveResult;
  pathname: string;
  /** Süzgeç yalnız `archive` görünümünde vardır; diğerlerinde adres süzgeçtir. */
  variant: 'archive' | 'topic' | 'series';
  title: string;
  description: string;
  parent?: { label: string; href: string };
  cover?: string;
  illustration: string;
  newsletter: boolean;
}) {
  const { q, category, tag, series } = result.query;
  const filtered = variant === 'archive' && Boolean(q || category || tag || series);
  const offset = (result.page - 1) * result.pageSize;
  const otherTopics = result.categories.filter((item) => item.slug !== category);
  const pageNote =
    result.totalPages > 1 ? `, ${result.page}/${result.totalPages}. sayfa` : '';

  return (
    <main id="blog-content" className="flex-1 pb-10">
      <BlogPageHead cover={cover} illustration={illustration}>
        {parent ? (
          <Link href={parent.href} className="blog-focus-ring blog-chip mb-3">
            {parent.label}
          </Link>
        ) : null}
        <BlogPageTitle>{title}</BlogPageTitle>
        <p className="mt-4 max-w-[29rem] text-xl leading-normal text-blog-muted">
          {description}
        </p>
      </BlogPageHead>

      <div className="blog-container pt-3">
        {variant === 'archive' ? (
          <div className="mb-6">
            <BlogArchiveFilters action={pathname} result={result} />
          </div>
        ) : null}

        {result.total > 0 ? (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <p className="text-xl">
              <strong>
                {q ? `“${q}” için ` : ''}
                {result.total} yazı{pageNote}
              </strong>
              {variant === 'series' && result.total > 1
                ? '. Yazıların sırasıyla okunması önerilir.'
                : ''}
            </p>
            {variant === 'series' && result.page === 1 ? (
              <Link
                href={`/blog/${result.posts[0].slug}`}
                className="blog-focus-ring blog-button blog-button--primary"
              >
                İlk yazıyı okuyun
              </Link>
            ) : null}
            {filtered ? (
              <Link
                href="/blog/arsiv"
                className="blog-focus-ring blog-link inline-flex min-h-11 items-center rounded font-bold"
              >
                {q ? 'Aramayı temizle' : 'Süzgeçleri temizle'}
              </Link>
            ) : null}
          </div>
        ) : null}

        {result.posts.length ? (
          variant === 'series' ? (
            <SeriesPostList posts={result.posts} offset={offset} />
          ) : (
            <BlogPostGrid posts={result.posts} headingLevel="h2" />
          )
        ) : (
          <section className="blog-panel p-6 lg:p-9">
            <h2 className="blog-article-title text-[1.625rem] leading-tight">
              {filtered ? 'Eşleşen yazı bulunamadı' : 'Yazılar hazırlanıyor'}
            </h2>
            <p className="mt-2.5 max-w-[42rem]">
              {filtered
                ? 'Arama ifadesini sadeleştirebilir ya da başka bir konu seçebilirsiniz.'
                : variant === 'topic'
                  ? 'Bu konuda henüz yayımlanmış bir inceleme bulunmamaktadır. Diğer konuları inceleyebilirsiniz.'
                  : variant === 'series'
                    ? 'Bu seride henüz yayımlanmış bir yazı bulunmamaktadır.'
                    : 'Yayımlandıklarında burada görünecekler.'}
            </p>
            {filtered ? (
              <Link
                href="/blog/arsiv"
                className="blog-focus-ring blog-button blog-button--green mt-5"
              >
                Bütün yazılar
              </Link>
            ) : null}
          </section>
        )}

        <BlogPagination
          pathname={pathname}
          page={result.page}
          totalPages={result.totalPages}
          // Konu sayfasında süzgeç adresin kendisidir; sorguda yinelenirse aynı
          // sayfa için ikinci bir adres doğar.
          query={
            variant === 'archive'
              ? { q, kategori: category, etiket: tag, seri: series }
              : {}
          }
        />
      </div>

      {variant === 'topic' && otherTopics.length ? (
        <section className="blog-container pt-14 lg:pt-16">
          <BlogSectionHeading heading={category ? 'Diğer konular' : 'Konular'} />
          <BlogTopicList categories={otherTopics} />
        </section>
      ) : null}

      {newsletter ? (
        <div className="pt-14 lg:pt-16">
          <BlogNewsletterCard id="blog-bulten" source="blog-archive" />
        </div>
      ) : null}
    </main>
  );
}
