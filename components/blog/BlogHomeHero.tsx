import Image from 'next/image';
import Link from 'next/link';
import { HOME_ILLUSTRATION } from '@/lib/blog/illustrations';
import type { BlogCategory, BlogPostSummary } from '@/lib/blog/types';
import { BlogCategoryIcon } from './BlogCategoryIcon';
import { BlogHeadBackdrop, BlogWave } from './BlogPageHead';
import { BlogSearchField } from './BlogSearchField';

export function BlogHomeHero({
  id,
  headingLevel: Heading,
  first,
  heading,
  description,
  latestPost,
  topics,
  showSearch,
  newsletterOpen,
  empty,
}: {
  id: string;
  headingLevel: 'h1' | 'h2';
  /** Yeşil zemin üst menünün altına uzanır; yalnız ilk bölümde çizilir. */
  first: boolean;
  heading: string;
  description: string;
  latestPost?: BlogPostSummary;
  topics: BlogCategory[];
  showSearch: boolean;
  newsletterOpen: boolean;
  empty: boolean;
}) {
  return (
    <section className={first ? '' : 'pt-4'}>
      <div className="relative isolate">
        {first ? <BlogHeadBackdrop /> : null}
        <div className="blog-container grid grid-cols-1 items-center gap-x-10 gap-y-7 pt-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:pt-1">
          <div className="min-w-0">
            <Heading className="blog-article-title text-[clamp(2rem,9.8vw,2.625rem)] leading-[1.14] tracking-[-0.02em] lg:text-[clamp(2.75rem,4.3vw,3.4375rem)]">
              {heading}
            </Heading>
            {description ? (
              <p className="mt-4 max-w-[27rem] text-xl leading-normal text-blog-muted lg:mt-5">
                {description}
              </p>
            ) : null}
            {empty ? (
              <p className="mt-4 max-w-[27rem] font-bold">
                İlk yazılar hazırlanıyor. Yayımlandıklarında burada görünecekler.
              </p>
            ) : null}
            {!empty || newsletterOpen ? (
              <Link
                href={empty ? '#blog-bulten' : '/blog/arsiv'}
                className="blog-focus-ring blog-button blog-button--primary mt-6"
              >
                {empty ? 'Bültene abone olun' : 'Yazıları inceleyin'}
              </Link>
            ) : null}
            {showSearch && !empty ? (
              <form action="/blog/ara" role="search" className="mt-7">
                <BlogSearchField id={`blog-search-${id}`} tone="green" />
              </form>
            ) : null}
          </div>
          <div className="relative min-w-0">
            <Image
              src={HOME_ILLUSTRATION}
              alt=""
              width={1100}
              height={960}
              unoptimized
              loading="eager"
              fetchPriority={first ? 'high' : undefined}
              className="h-auto w-full"
            />
            {latestPost ? (
              <Link
                href={`/blog/${latestPost.slug}`}
                className="blog-focus-ring relative mx-3.5 -mt-9 block rounded-[0.875rem] bg-blog-sage-soft px-[1.125rem] py-3.5 text-base leading-[1.3] text-blog-on-sage shadow-[0_8px_18px_rgba(31,42,33,0.25)] hover:underline hover:underline-offset-4 lg:absolute lg:bottom-6 lg:right-6 lg:m-0 lg:max-w-[15rem]"
              >
                <span className="block text-blog-on-sage-muted">Son yazı</span>
                <strong className="line-clamp-3 font-bold">{latestPost.title}</strong>
              </Link>
            ) : null}
          </div>
        </div>
        <BlogWave className="mt-1 lg:-mt-7" />
      </div>
      {topics.length ? (
        <nav aria-label="Konular" className="blog-container pt-3">
          <ul className="grid grid-cols-2 gap-x-4 gap-y-3 sm:flex sm:flex-wrap sm:gap-x-8">
            {topics.map((topic) => (
              <li key={topic.id}>
                <Link
                  href={`/blog/kategori/${topic.slug}`}
                  className="blog-focus-ring inline-flex min-h-12 items-center gap-3 rounded-lg font-bold leading-tight transition-colors hover:text-blog-link"
                >
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-blog-sage-soft text-blog-green">
                    <BlogCategoryIcon icon={topic.icon} className="h-[1.6rem] w-[1.6rem]" />
                  </span>
                  {topic.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </section>
  );
}
