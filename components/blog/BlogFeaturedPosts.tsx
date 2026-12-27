import Link from 'next/link';
import { listIllustrations } from '@/lib/blog/illustrations';
import type { BlogPostSummary } from '@/lib/blog/types';
import { BlogCover } from './BlogCover';
import { BlogPostGrid, BlogPostMeta, CARD_LINK_CLASS } from './BlogPostCard';

function FeaturedTitle({ post, className }: { post: BlogPostSummary; className: string }) {
  return (
    <h3 lang={post.locale} className={`blog-article-title ${className}`}>
      <Link href={`/blog/${post.slug}`} className={`${CARD_LINK_CLASS} hover:text-inherit hover:underline hover:decoration-2 hover:underline-offset-4`}>
        {post.title}
      </Link>
    </h3>
  );
}

export function BlogFeaturedPosts({
  posts,
  heading,
  description,
}: {
  posts: BlogPostSummary[];
  heading: string;
  description: string;
}) {
  const many = posts.length > 3;
  const illustrations = listIllustrations(posts);
  return (
    <section className="blog-container">
      <div
        className={`rounded-[0.875rem] bg-blog-sage p-6 text-blog-on-sage shadow-[0_12px_26px_rgba(38,40,31,0.14)] lg:p-10 ${
          many
            ? ''
            : 'grid items-center gap-x-9 gap-y-7 lg:grid-cols-[14rem_minmax(0,1fr)]'
        }`}
      >
        <div
          className={
            many ? 'mb-7 flex flex-wrap items-end justify-between gap-x-10 gap-y-4' : ''
          }
        >
          <div>
            <h2 className="blog-article-title text-[1.75rem] leading-[1.15] sm:text-[2rem]">
              {heading || 'Öne çıkanlar'}
            </h2>
            {description ? <p className="mt-2.5">{description}</p> : null}
          </div>
          <Link
            href="/blog/arsiv"
            className={`blog-focus-ring blog-button blog-button--plain ${many ? '' : 'mt-5'}`}
          >
            Bütün yazılar
          </Link>
        </div>

        {posts.length === 1 ? (
          <article className="relative grid items-center gap-x-7 gap-y-5 sm:grid-cols-2">
            <BlogCover
              src={posts[0].coverImageUrl}
              alt=""
              illustration={illustrations[0]}
              sizes="(max-width: 639px) 100vw, 380px"
              className="h-56 rounded-[0.875rem] rounded-tl-[6rem]"
            />
            <div>
              <FeaturedTitle post={posts[0]} className="text-[1.625rem] leading-[1.2]" />
              {posts[0].excerpt ? (
                <p className="mb-3 mt-2.5 line-clamp-3">{posts[0].excerpt}</p>
              ) : null}
              <BlogPostMeta post={posts[0]} onSage />
            </div>
          </article>
        ) : many ? (
          <BlogPostGrid posts={posts} />
        ) : (
          <ul
            className={`grid gap-x-6 gap-y-5 ${
              posts.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'
            }`}
          >
            {posts.map((post, index) => (
              <li
                key={post.id}
                className={
                  index ? 'md:border-l md:border-blog-on-sage/20 md:pl-6' : undefined
                }
              >
                <article className="relative flex items-center gap-4 md:block md:text-center">
                  <BlogCover
                    src={post.coverImageUrl}
                    alt=""
                    illustration={illustrations[index]}
                    sizes="176px"
                    className="h-24 w-24 shrink-0 rounded-full border-4 border-blog-bg sm:h-28 sm:w-28 md:mx-auto md:h-36 md:w-36 xl:h-44 xl:w-44 md:border-[6px] md:shadow-[0_10px_22px_rgba(31,42,33,0.25)]"
                  />
                  <div className="min-w-0">
                    <FeaturedTitle post={post} className="mb-1.5 text-[1.1875rem] leading-[1.27] md:mt-[1.125rem] md:text-xl md:leading-[1.27]" />
                    <BlogPostMeta post={post} onSage />
                  </div>
                </article>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
