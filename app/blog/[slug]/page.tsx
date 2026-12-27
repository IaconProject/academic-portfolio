import type { Metadata } from 'next';
import 'katex/dist/katex.min.css';
import Link from 'next/link';
import {
  BlogCopyCitationButton,
  BlogReadingProgress,
  BlogShareButton,
  BlogTableOfContents,
} from '@/components/blog/BlogArticleTools';
import { BlogCategoryIcon } from '@/components/blog/BlogCategoryIcon';
import { BlogCover } from '@/components/blog/BlogCover';
import { BlogJsonLd } from '@/components/blog/BlogJsonLd';
import { BlogNewsletterCard } from '@/components/blog/BlogNewsletterCard';
import { BlogPageHead, BlogPageTitle } from '@/components/blog/BlogPageHead';
import { BlogPostAnalytics } from '@/components/blog/BlogPostAnalytics';
import { BlogPostGrid } from '@/components/blog/BlogPostCard';
import { BlogSectionHeading } from '@/components/blog/BlogSectionHeading';
import {
  buildCitation,
  renderAcademicHtml,
  shouldNumberSections,
  sourceAnchor,
} from '@/lib/blog/academic';
import { renderBlogContentHtml } from '@/lib/blog/content';
import { formatBlogDate } from '@/lib/blog/format';
import { postIllustration } from '@/lib/blog/illustrations';
import { renderBlogMath } from '@/lib/blog/math';
import { redirectOrNotFound } from '@/lib/blog/not-found';
import { getBlogChrome, getBlogPostBySlug } from '@/lib/blog/repository';
import { breadcrumbJsonLd, buildBlogMetadata } from '@/lib/blog/seo';
import {
  absoluteUrl,
  authorNode,
  indexableImageUrl,
  personNode,
} from '@/lib/seo';
import type { BlogPost } from '@/lib/blog/types';
import { safeHttpUrl } from '@/lib/url-security';

export const revalidate = 300;

/** Yazılar ilk istekte üretilip önbelleğe alınır; boş liste ISR'yi açar. */
export function generateStaticParams() {
  return [];
}

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const [post, chrome] = await Promise.all([
    getBlogPostBySlug(slug),
    getBlogChrome(),
  ]);
  if (!post) return {};

  const canonical = safeHttpUrl(post.canonicalUrl) || `/blog/${post.slug}`;
  const cover = safeHttpUrl(post.coverImageUrl);
  return {
    ...buildBlogMetadata(chrome, {
      title: post.seoTitle || post.title,
      description: post.seoDescription || post.excerpt,
      canonical,
      index: post.allowIndexing,
      keywords: postKeywords(post),
      image: cover ? { url: cover, alt: post.coverImageAlt } : 'file',
      article: {
        publishedTime: post.publishedAt,
        modifiedTime: post.updatedAt,
        authors: [post.authorName],
        section: post.category?.name,
        tags: post.tags.map((tag) => tag.name),
      },
    }),
    authors: [
      post.authorName === chrome.settings.authorName
        ? { name: post.authorName, url: absoluteUrl('/') }
        : { name: post.authorName },
    ],
    category: post.category?.name,
  };
}

function postKeywords(post: BlogPost): string[] {
  return Array.from(
    new Set(
      [
        post.focusKeyword,
        ...post.relatedKeywords,
        ...post.tags.map((tag) => tag.name),
      ].filter((value): value is string => Boolean(value))
    )
  );
}

/** Yazı yayından en az bir gün sonra değiştiyse güncelleme tarihi gösterilir. */
function revisedAt(post: BlogPost): string | undefined {
  if (!post.updatedAt || !post.publishedAt) return undefined;
  const elapsed = Date.parse(post.updatedAt) - Date.parse(post.publishedAt);
  return elapsed >= 24 * 60 * 60 * 1000 ? post.updatedAt : undefined;
}

function sourceUrl(url?: string, doi?: string) {
  return safeHttpUrl(url) || (doi ? safeHttpUrl(`https://doi.org/${doi}`) : undefined);
}

/** h2–h3 başlıkları; bölümler metindekiyle aynı sayıları taşır. */
function tableOfContents(post: BlogPost) {
  const headings = post.tableOfContents.filter(
    (item) =>
      item &&
      typeof item.id === 'string' &&
      typeof item.text === 'string' &&
      (item.level === 2 || item.level === 3)
  );
  const numbered = shouldNumberSections(headings);
  const sections = headings.filter((item) => item.level === 2);
  const toc = headings.map((item) => ({
    id: item.id,
    level: item.level,
    label:
      numbered && item.level === 2
        ? `${sections.indexOf(item) + 1}. ${item.text}`
        : item.text,
  }));
  if (toc.length && post.sources.length) {
    toc.push({ id: 'kaynaklar-basligi', level: 2, label: 'Kaynaklar' });
  }
  return { toc, numbered };
}

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;
  const [post, { settings }] = await Promise.all([
    getBlogPostBySlug(slug),
    getBlogChrome(),
  ]);
  if (!post) return redirectOrNotFound(`/blog/${slug}`);

  const path = `/blog/${post.slug}`;
  const canonical = safeHttpUrl(post.canonicalUrl) || absoluteUrl(path);
  const description = post.seoDescription || post.excerpt;
  const contentHtml = renderBlogMath(
    renderAcademicHtml(
      renderBlogContentHtml(post.contentHtml, post.contentText),
      post.sources
    )
  );
  const updatedAt = revisedAt(post);
  const { toc, numbered } = tableOfContents(post);
  const isSiteAuthor = post.authorName === settings.authorName;
  const citation = buildCitation({
    authorName: post.authorName,
    title: post.title,
    siteName: settings.siteName,
    url: canonical,
    publishedAt: post.publishedAt,
  });
  const facts = [
    post.publishedAt && { label: 'Yayım tarihi', date: post.publishedAt },
    updatedAt && { label: 'Güncelleme', date: updatedAt },
    { label: 'Okuma süresi', text: `${post.readingMinutes} dakika` },
    post.sources.length && {
      label: 'Kaynak',
      text: String(post.sources.length),
    },
  ].filter(Boolean) as Array<{ label: string; date?: string; text?: string }>;
  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': `${canonical}#article`,
    mainEntityOfPage: canonical,
    headline: post.title,
    alternativeHeadline: post.subtitle || undefined,
    description,
    image:
      indexableImageUrl(post.coverImageUrl) ||
      absoluteUrl(`${path}/opengraph-image`),
    datePublished: post.publishedAt,
    dateModified: post.updatedAt || post.publishedAt,
    inLanguage: 'tr-TR',
    articleSection: post.category?.name,
    keywords: postKeywords(post),
    isPartOf: { '@id': `${absoluteUrl('/blog')}#blog` },
    wordCount: post.wordCount || undefined,
    timeRequired: `PT${post.readingMinutes}M`,
    author: authorNode(post.authorName, settings.authorName),
    publisher: personNode(settings.authorName),
    citation: post.sources.length
      ? post.sources.map((source) => ({
          '@type': 'CreativeWork',
          name: source.title,
          author: source.authors.join(', ') || undefined,
          publisher: source.publisher || undefined,
          datePublished: source.publicationYear
            ? String(source.publicationYear)
            : undefined,
          url: sourceUrl(source.url, source.doi),
        }))
      : undefined,
  };

  // Konuda yeterli yazı yoksa liste yeni yazılarla tamamlanır.
  const relatedHeading =
    post.category &&
    post.relatedPosts.every((item) => item.category?.id === post.category?.id)
      ? 'İlgili incelemeler'
      : 'Diğer incelemeler';

  return (
    <main id="blog-content" className="flex-1 pb-10">
      <BlogPostAnalytics postId={post.id} />
      <BlogReadingProgress />
      <BlogJsonLd data={articleJsonLd} />
      <BlogJsonLd
        data={breadcrumbJsonLd([
          { name: 'Blog', path: '/blog' },
          ...(post.category
            ? [
                {
                  name: post.category.name,
                  path: `/blog/kategori/${post.category.slug}`,
                },
              ]
            : [{ name: 'Yazı arşivi', path: '/blog/arsiv' }]),
          { name: post.title, path },
        ])}
      />

      <article lang={post.locale}>
        <BlogPageHead
          size="article"
          cover={post.coverImageUrl}
          coverAlt={post.coverImageAlt || post.title}
          illustration={postIllustration(post)}
        >
          <header>
            {post.category ? (
              <Link
                href={`/blog/kategori/${post.category.slug}`}
                className="blog-focus-ring blog-chip mb-3"
              >
                <BlogCategoryIcon icon={post.category.icon} className="h-[1.35rem] w-[1.35rem]" />
                {post.category.name}
              </Link>
            ) : null}
            <BlogPageTitle>{post.title}</BlogPageTitle>
            {post.subtitle ? (
              <p className="mt-4 text-xl leading-normal text-blog-muted">
                {post.subtitle}
              </p>
            ) : null}
            <p className="mt-5 text-xl font-semibold">
              {isSiteAuthor ? (
                <Link href="/" rel="author" className="blog-focus-ring rounded hover:underline hover:underline-offset-4">
                  {post.authorName}
                </Link>
              ) : (
                post.authorName
              )}
            </p>
            <dl className="mt-3.5 flex flex-wrap gap-x-9 gap-y-2.5 border-t border-blog-sage pt-3.5 text-base leading-[1.4]">
              {facts.map((fact) => (
                <div key={fact.label}>
                  <dt className="text-blog-muted">{fact.label}</dt>
                  <dd className="font-semibold">
                    {fact.date ? (
                      <time dateTime={fact.date}>{formatBlogDate(fact.date)}</time>
                    ) : (
                      fact.text
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </header>
        </BlogPageHead>

        <div className="blog-container grid grid-cols-1 gap-x-12 gap-y-7 pt-3 lg:grid-cols-[13.75rem_minmax(0,1fr)] lg:pt-7 xl:grid-cols-[13.75rem_minmax(0,1fr)_13.75rem]">
          <div>
            {toc.length ? (
              <>
                <details className="blog-panel group px-4 lg:hidden">
                  <summary className="blog-focus-ring flex min-h-[3.25rem] cursor-pointer list-none items-center justify-between rounded-lg font-bold [&::-webkit-details-marker]:hidden">
                    İçindekiler
                    <span className="text-2xl leading-none transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                  </summary>
                  <div className="pb-3">
                    <BlogTableOfContents items={toc} />
                  </div>
                </details>
                <nav
                  aria-label="İçindekiler"
                  className="sticky top-8 hidden max-h-[calc(100vh-4rem)] overflow-y-auto lg:block"
                >
                  <p className="mb-2 pl-3.5 font-bold">İçindekiler</p>
                  <BlogTableOfContents items={toc} />
                </nav>
              </>
            ) : null}
          </div>

          <div className="mx-auto w-full min-w-0 max-w-[44rem]" data-blog-article>
            {post.excerpt || post.tags.length ? (
              <section
                aria-label={post.excerpt ? undefined : 'Anahtar kelimeler'}
                aria-labelledby={post.excerpt ? 'blog-ozet' : undefined}
                className="mb-8 rounded-md border border-t-4 border-blog-line border-t-blog-green bg-blog-card p-5 lg:mb-9 lg:p-7"
              >
                {post.excerpt ? (
                  <>
                    <h2 id="blog-ozet" className="blog-article-title mb-2 text-[1.3125rem] leading-tight">
                      Özet
                    </h2>
                    <p className="blog-serif text-[1.0625rem] leading-[1.6] lg:text-lg lg:leading-[1.6]">{post.excerpt}</p>
                  </>
                ) : null}
                {post.tags.length ? (
                  <p className={`text-[1.0625rem] leading-relaxed ${post.excerpt ? 'mt-3.5' : ''}`}>
                    <strong>Anahtar kelimeler:</strong>{' '}
                    {post.tags.map((tag, index) => (
                      <span key={tag.id}>
                        {index ? ', ' : ''}
                        <Link href={`/blog/etiket/${tag.slug}`} className="blog-focus-ring blog-link rounded">
                          {tag.name}
                        </Link>
                      </span>
                    ))}
                  </p>
                ) : null}
              </section>
            ) : null}

            <div
              className={`blog-prose ${numbered ? 'blog-prose--numbered' : ''}`}
              dangerouslySetInnerHTML={{ __html: contentHtml }}
            />

            {post.sources.length ? (
              <section className="mt-12 lg:mt-14" aria-labelledby="kaynaklar-basligi">
                <h2
                  id="kaynaklar-basligi"
                  className="blog-article-title scroll-mt-8 text-[1.625rem] leading-[1.22] lg:text-[1.9375rem]"
                >
                  Kaynaklar
                </h2>
                <ol className="blog-serif mt-2 text-[1.0625rem] leading-[1.45]">
                  {post.sources.map((source, index) => {
                    const href = sourceUrl(source.url, source.doi);
                    const authors = source.authors.join(', ');
                    const publication = [source.publisher, source.publicationYear]
                      .filter(Boolean)
                      .join(', ');
                    return (
                      <li
                        key={source.id}
                        id={sourceAnchor(index + 1)}
                        className="flex scroll-mt-8 gap-3.5 rounded-md py-3 target:bg-blog-sage-soft target:px-3 target:text-blog-on-sage"
                      >
                        <span className="min-w-7 shrink-0 font-semibold">[{index + 1}]</span>
                        <span className="min-w-0 [overflow-wrap:anywhere]">
                          {authors ? `${authors}, ` : ''}
                          {href ? (
                            <a href={href} target="_blank" rel="noopener noreferrer" className="blog-focus-ring blog-link rounded">
                              {source.title}
                            </a>
                          ) : (
                            source.title
                          )}
                          {publication ? `, ${publication}` : ''}.
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ) : null}

            <section aria-labelledby="blog-atif" className="blog-panel mt-8 p-5 lg:p-7">
              <h2 id="blog-atif" className="blog-article-title mb-2 text-[1.3125rem] leading-tight">
                Bu yazıya atıf
              </h2>
              <p className="blog-serif text-[1.0625rem] leading-normal [overflow-wrap:anywhere]">
                {citation.before}
                <em className="blog-serif-italic">{citation.title}</em>
                {citation.after}
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <BlogCopyCitationButton
                  citation={`${citation.before}${citation.title}${citation.after}`}
                />
                <BlogShareButton title={post.title} />
              </div>
            </section>

            {isSiteAuthor && settings.authorBio ? (
              <section aria-labelledby="blog-yazar" className="blog-panel mt-5 p-5 lg:p-7">
                <h2 id="blog-yazar" className="blog-article-title text-[1.3125rem] leading-tight">
                  {post.authorName}
                </h2>
                <p className="mt-1.5 text-[1.0625rem]">{settings.authorBio}</p>
                <Link href="/" className="blog-focus-ring blog-link mt-1 inline-flex min-h-11 items-center rounded font-bold">
                  Yazar hakkında
                </Link>
              </section>
            ) : null}

            {post.series && post.seriesPosition ? (
              <nav
                aria-label="Seri içinde gezinme"
                className="mt-8 rounded-[0.875rem] bg-blog-sage-soft p-5 text-blog-on-sage lg:mt-11 lg:p-7"
              >
                <p className="text-[1.0625rem]">
                  <Link href={`/blog/seri/${post.series.slug}`} className="blog-focus-ring rounded font-bold hover:underline hover:underline-offset-4">
                    {post.series.title}
                  </Link>{' '}
                  serisi, {post.seriesPosition.position}. yazı
                </p>
                {post.seriesPosition.previous || post.seriesPosition.next ? (
                  <ul className="mt-4 grid gap-[1.125rem] sm:grid-cols-2">
                    {[
                      { label: 'Önceki yazı', item: post.seriesPosition.previous },
                      { label: 'Sonraki yazı', item: post.seriesPosition.next },
                    ].map(({ label, item }) =>
                      item ? (
                        <li key={label}>
                          <Link
                            href={`/blog/${item.slug}`}
                            className="blog-focus-ring flex items-center gap-3.5 rounded-lg hover:underline hover:underline-offset-4"
                          >
                            <BlogCover
                              src={item.coverImageUrl}
                              alt=""
                              illustration={postIllustration(item)}
                              sizes="80px"
                              className="h-20 w-20 shrink-0 rounded-full"
                            />
                            <span className="min-w-0">
                              <span className="block text-base">{label}</span>
                              <strong className="block text-[1.0625rem] leading-[1.3] [overflow-wrap:anywhere]">
                                {item.title}
                              </strong>
                            </span>
                          </Link>
                        </li>
                      ) : null
                    )}
                  </ul>
                ) : null}
              </nav>
            ) : null}
          </div>
        </div>
      </article>

      {post.relatedPosts.length ? (
        <section className="blog-container pt-14 lg:pt-16">
          <BlogSectionHeading heading={relatedHeading} />
          <BlogPostGrid posts={post.relatedPosts} />
        </section>
      ) : null}

      {settings.newsletter.enabled ? (
        <div className="pt-14 lg:pt-16">
          <BlogNewsletterCard id="blog-bulten" source="blog-post" postId={post.id} />
        </div>
      ) : null}
    </main>
  );
}
