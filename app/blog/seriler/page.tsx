import type { Metadata } from 'next';
import Link from 'next/link';
import { BlogCover } from '@/components/blog/BlogCover';
import { BlogJsonLd } from '@/components/blog/BlogJsonLd';
import { BlogNewsletterCard } from '@/components/blog/BlogNewsletterCard';
import { BlogPageHead, BlogPageTitle } from '@/components/blog/BlogPageHead';
import { CARD_LINK_CLASS } from '@/components/blog/BlogPostCard';
import { listIllustrations, SERIES_ILLUSTRATION } from '@/lib/blog/illustrations';
import {
  getBlogArchive,
  getBlogChrome,
  getPublishedTopics,
  getBlogIndexStats,
} from '@/lib/blog/repository';
import {
  buildBlogMetadata,
  hasIndexablePosts,
  itemListJsonLd,
} from '@/lib/blog/seo';
import { absoluteUrl } from '@/lib/seo';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const [chrome, stats] = await Promise.all([
    getBlogChrome(),
    getBlogIndexStats(),
  ]);
  return buildBlogMetadata(chrome, {
    title: 'Öğrenme serileri',
    description:
      'Karmaşık teknolojileri doğru sırayla öğrenmek için hazırlanmış adım adım blog serileri.',
    canonical: '/blog/seriler',
    index: Object.values(stats.series).some(hasIndexablePosts),
  });
}

export default async function BlogSeriesPage() {
  const [{ series }, { settings }, published] = await Promise.all([
    getBlogArchive({ pageSize: 3 }),
    getBlogChrome(),
    getPublishedTopics(),
  ]);
  const illustrations = listIllustrations(series);
  const description =
    'Bir konuyu parçalı yazılar arasında kaybolmadan, temelden ileri seviyeye doğru izleyin.';

  return (
    <main id="blog-content" className="flex-1 pb-10">
      <BlogJsonLd
        data={itemListJsonLd(settings, {
          name: 'Öğrenme serileri',
          description,
          path: '/blog/seriler',
          items: series.map((item) => ({
            '@type': 'CollectionPage',
            name: item.title,
            url: absoluteUrl(`/blog/seri/${item.slug}`),
          })),
        })}
      />
      <BlogPageHead illustration={SERIES_ILLUSTRATION}>
        <BlogPageTitle>Öğrenme serileri</BlogPageTitle>
        <p className="mt-4 max-w-[29rem] text-xl leading-normal text-blog-muted">
          {description}
        </p>
      </BlogPageHead>

      <div className="blog-container pt-3">
        {series.length ? (
          <ul className="grid gap-[1.125rem] md:grid-cols-2">
            {series.map((item, index) => (
              <li key={item.id} className="grid">
                <article className="blog-panel relative overflow-hidden">
                  <BlogCover
                    src={item.coverImageUrl}
                    alt=""
                    illustration={illustrations[index]}
                    sizes="(max-width: 767px) 100vw, 530px"
                    className="h-52 lg:h-60"
                  />
                  <div className="p-5 lg:p-7">
                    <h2 className="blog-article-title text-[1.625rem] leading-[1.2]">
                      {published.series.has(item.id) ? (
                        <Link href={`/blog/seri/${item.slug}`} className={CARD_LINK_CLASS}>
                          {item.title}
                        </Link>
                      ) : (
                        item.title
                      )}
                    </h2>
                    {item.description ? (
                      <p className="mt-2.5 text-blog-muted">{item.description}</p>
                    ) : null}
                    {published.series.has(item.id) ? null : (
                      <p className="mt-2.5 font-bold">Yazıları hazırlanıyor.</p>
                    )}
                  </div>
                </article>
              </li>
            ))}
          </ul>
        ) : (
          <section className="blog-panel p-6 lg:p-9">
            <h2 className="blog-article-title text-[1.625rem] leading-tight">
              İlk seri hazırlanıyor
            </h2>
            <p className="mt-2.5 max-w-[42rem]">
              Seriler, bir konuyu temelden ileri düzeye doğru sırayla inceler.
              Yayımlandıklarında burada görünecekler.
            </p>
            <Link href="/blog/arsiv" className="blog-focus-ring blog-button blog-button--green mt-5">
              Bütün yazılar
            </Link>
          </section>
        )}
      </div>

      {settings.newsletter.enabled ? (
        <div className="pt-14 lg:pt-16">
          <BlogNewsletterCard id="blog-bulten" source="blog-series" />
        </div>
      ) : null}
    </main>
  );
}
