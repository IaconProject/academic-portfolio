import type { ReactNode } from 'react';
import Link from 'next/link';
import { sanitizeBlogHtml } from '@/lib/blog/content';
import { SERIES_ILLUSTRATION } from '@/lib/blog/illustrations';
import { getPublishedTopics } from '@/lib/blog/repository';
import type {
  BlogHomeData,
  BlogHomeSection,
  BlogPostSummary,
} from '@/lib/blog/types';
import { BlogCover } from './BlogCover';
import { BlogFeaturedPosts } from './BlogFeaturedPosts';
import { BlogHomeHero } from './BlogHomeHero';
import { BlogNewsletterCard } from './BlogNewsletterCard';
import { BlogPostGrid } from './BlogPostCard';
import { BlogSectionHeading } from './BlogSectionHeading';
import { BlogTopicList } from './BlogTopicList';

function sectionLimit(section: BlogHomeSection, fallback: number) {
  const configured = Number(section.config.limit);
  return Number.isFinite(configured)
    ? Math.min(12, Math.max(1, configured))
    : fallback;
}

function newestPost(posts: BlogPostSummary[]): BlogPostSummary | undefined {
  // Sabitlenen yazılar listenin başındadır; en yenisi onlar olmayabilir.
  return posts.reduce<BlogPostSummary | undefined>(
    (newest, post) =>
      !newest || (post.publishedAt || '') > (newest.publishedAt || '')
        ? post
        : newest,
    undefined,
  );
}

/** Bölümler paneldeki sırayla çizilir. */
export async function BlogHomeSections({ data }: { data: BlogHomeData }) {
  const published = await getPublishedTopics();
  const { sections, categories, settings } = data;
  const empty = !data.latestPosts.length;
  const featuredSection = sections.find(
    (section) => section.sectionType === 'featured_posts',
  );
  const featured = featuredSection
    ? data.featuredPosts.slice(0, sectionLimit(featuredSection, 3))
    : [];
  const featuredIds = new Set(featured.map((post) => post.id));
  const latest = data.latestPosts.filter((post) => !featuredIds.has(post.id));
  const newest = newestPost(data.latestPosts);
  // Bir bölüm panelde çoğaltılabilir; kimlik ve h1 yalnız ilkinde kullanılır.
  const firstOf = (type: BlogHomeSection['sectionType']) =>
    sections.find((section) => section.sectionType === type)?.id;
  const heroId = firstOf('hero');
  const newsletterId = settings.newsletter.enabled
    ? firstOf('newsletter')
    : undefined;

  function render(section: BlogHomeSection, index: number): ReactNode {
    switch (section.sectionType) {
      case 'hero': {
        return (
          <BlogHomeHero
            id={section.id}
            headingLevel={section.id === heroId ? 'h1' : 'h2'}
            first={index === 0}
            heading={section.heading || settings.tagline}
            description={section.subheading || settings.description}
            latestPost={
              newest && !featuredIds.has(newest.id) ? newest : undefined
            }
            topics={
              // Konular bölümü yayındaysa aynı liste ikinci kez çizilmez.
              section.config.showTopics === false || firstOf('category_grid')
                ? []
                : categories.filter((item) => published.categories.has(item.id))
            }
            showSearch={section.config.showSearch !== false}
            newsletterOpen={Boolean(newsletterId)}
            empty={empty}
          />
        );
      }

      case 'featured_posts':
        return featured.length ? (
          <BlogFeaturedPosts
            posts={featured}
            heading={section.heading}
            description={section.subheading}
          />
        ) : null;

      case 'latest_posts': {
        const posts = latest.slice(0, sectionLimit(section, 6));
        if (!posts.length) {
          return empty && !heroId ? (
            <div className="blog-container">
              <p className="blog-panel p-6 font-bold">
                İlk yazılar hazırlanıyor. Yayımlandıklarında burada görünecekler.
              </p>
            </div>
          ) : null;
        }
        return (
          <section className="blog-container">
            <BlogSectionHeading
              heading={section.heading || 'Son yayınlar'}
              description={section.subheading}
            />
            <BlogPostGrid posts={posts} />
            {!featured.length ? (
              <p className="mt-7 text-center">
                <Link
                  href="/blog/arsiv"
                  className="blog-focus-ring blog-button blog-button--outline"
                >
                  Bütün yazılar
                </Link>
              </p>
            ) : null}
          </section>
        );
      }

      case 'category_grid': {
        const topics = categories.slice(0, sectionLimit(section, 6));
        if (!topics.length) return null;
        return (
          <section className="blog-container">
            {empty ? (
              <h2 className="blog-article-title mb-7 text-[1.875rem] leading-tight">
                İnceleme alanları
              </h2>
            ) : (
              <BlogSectionHeading
                heading={section.heading || 'Konular'}
                description={section.subheading}
              />
            )}
            <BlogTopicList categories={topics} />
          </section>
        );
      }

      case 'series_spotlight': {
        const series =
          data.series.find((item) =>
            data.latestPosts.some((post) => post.series?.id === item.id),
          ) || data.series.find((item) => published.series.has(item.id));
        if (!series) return null;
        return (
          <section className="blog-container">
            <div className="grid overflow-hidden rounded-[0.875rem] bg-blog-sage-soft text-blog-on-sage shadow-[0_12px_26px_rgba(38,40,31,0.12)] md:grid-cols-2">
              <div className="p-6 lg:p-11">
                {section.heading ? (
                  <p className="mb-1.5 text-base font-bold">{section.heading}</p>
                ) : null}
                <h2 className="blog-article-title text-[1.75rem] leading-[1.15] sm:text-[2rem]">
                  {series.title}
                </h2>
                {series.description ? (
                  <p className="mt-3 max-w-[27rem]">{series.description}</p>
                ) : null}
                <Link
                  href={`/blog/seri/${series.slug}`}
                  className="blog-focus-ring blog-button blog-button--green mt-6"
                >
                  Seriyi inceleyin
                </Link>
              </div>
              <BlogCover
                src={series.coverImageUrl}
                alt=""
                illustration={SERIES_ILLUSTRATION}
                sizes="(max-width: 767px) 100vw, 540px"
                className="min-h-56 md:min-h-72 md:rounded-tl-[9.5rem] [&>img]:object-bottom"
              />
            </div>
          </section>
        );
      }

      case 'newsletter':
        return settings.newsletter.enabled ? (
          <BlogNewsletterCard
            id={section.id === newsletterId ? 'blog-bulten' : undefined}
            heading={section.heading || undefined}
            description={section.subheading || undefined}
            source="blog-home"
          />
        ) : null;

      case 'rich_text': {
        const html =
          typeof section.config.html === 'string'
            ? sanitizeBlogHtml(section.config.html)
            : '';
        if (!html) return null;
        return (
          <section className="blog-container">
            <div className="mx-auto max-w-[44rem]">
              {section.heading ? (
                <h2 className="blog-article-title mb-4 text-[1.875rem] leading-tight">
                  {section.heading}
                </h2>
              ) : null}
              <div
                className="blog-prose"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            </div>
          </section>
        );
      }

      default:
        return null;
    }
  }

  return (
    <div className="flex flex-col gap-14 pb-10 lg:gap-16">
      {heroId ? null : <h1 className="sr-only">{settings.siteName}</h1>}
      {sections.map((section, index) => {
        const content = render(section, index);
        return content ? <div key={section.id}>{content}</div> : null;
      })}
    </div>
  );
}
