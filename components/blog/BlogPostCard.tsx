import Link from 'next/link';
import { formatBlogDate } from '@/lib/blog/format';
import { listIllustrations } from '@/lib/blog/illustrations';
import type { BlogPostSummary } from '@/lib/blog/types';
import { BlogCover } from './BlogCover';

export function BlogPostMeta({
  post,
  onSage = false,
}: {
  post: BlogPostSummary;
  onSage?: boolean;
}) {
  return (
    <div className={`text-base leading-[1.4] ${onSage ? 'text-blog-on-sage' : 'text-blog-muted'}`}>
      {post.category ? (
        <p>
          <Link
            href={`/blog/kategori/${post.category.slug}`}
            className={`blog-focus-ring relative z-10 inline-block rounded py-0.5 font-bold hover:underline hover:underline-offset-4 ${
              onSage ? '' : 'text-blog-link'
            }`}
          >
            {post.category.name}
          </Link>
        </p>
      ) : null}
      <p>
        {post.publishedAt ? (
          <>
            <time dateTime={post.publishedAt}>
              {formatBlogDate(post.publishedAt)}
            </time>
            ,{' '}
          </>
        ) : null}
        <span className="whitespace-nowrap">{post.readingMinutes} dk</span>
      </p>
    </div>
  );
}

/** Bağlantı alanı `after` ile bütün karta yayılır; tek odak durağı kalır. */
export const CARD_LINK_CLASS =
  'blog-focus-ring rounded transition-colors after:absolute after:inset-0 hover:text-blog-link';

export function BlogPostCard({
  post,
  illustration,
  headingLevel: Heading = 'h3',
}: {
  post: BlogPostSummary;
  illustration: string;
  headingLevel?: 'h2' | 'h3';
}) {
  return (
    <article className="blog-panel relative flex gap-4 p-3 sm:gap-[1.125rem]">
      <BlogCover
        src={post.coverImageUrl}
        alt=""
        illustration={illustration}
        sizes="(max-width: 639px) 112px, 136px"
        className="min-h-40 w-[6.75rem] shrink-0 rounded-lg sm:w-[7.75rem]"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2 py-1 pr-1">
        <Heading
          lang={post.locale}
          className="blog-article-title text-[1.1875rem] leading-[1.27] text-blog-ink"
        >
          <Link href={`/blog/${post.slug}`} className={CARD_LINK_CLASS}>
            {post.title}
          </Link>
        </Heading>
        {post.excerpt ? (
          <p className="line-clamp-3 text-base leading-[1.45] text-blog-muted">
            {post.excerpt}
          </p>
        ) : null}
        <div className="mt-auto">
          <BlogPostMeta post={post} />
        </div>
      </div>
    </article>
  );
}

export function BlogPostGrid({
  posts,
  headingLevel,
}: {
  posts: BlogPostSummary[];
  headingLevel?: 'h2' | 'h3';
}) {
  const illustrations = listIllustrations(posts);
  return (
    <ul className="grid gap-4 md:grid-cols-2 lg:gap-[1.125rem] xl:grid-cols-3">
      {posts.map((post, index) => (
        <li key={post.id} className="grid">
          <BlogPostCard
            post={post}
            illustration={illustrations[index]}
            headingLevel={headingLevel}
          />
        </li>
      ))}
    </ul>
  );
}
