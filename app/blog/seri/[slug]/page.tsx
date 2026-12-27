import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BlogArchiveView } from '@/components/blog/BlogArchiveView';
import { BlogJsonLd } from '@/components/blog/BlogJsonLd';
import { SERIES_ILLUSTRATION } from '@/lib/blog/illustrations';
import { redirectOrNotFound } from '@/lib/blog/not-found';
import {
  getBlogArchive,
  getBlogChrome,
  getBlogIndexStats,
} from '@/lib/blog/repository';
import { positivePage, type BlogSearchParams } from '@/lib/blog/query';
import {
  blogPostListNode,
  breadcrumbJsonLd,
  buildBlogMetadata,
  hasIndexablePosts,
  itemListJsonLd,
  pagedPath,
  pagedTitle,
} from '@/lib/blog/seo';

export const revalidate = 300;

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<BlogSearchParams>;
}

async function seriesData(slug: string, page = 1) {
  const result = await getBlogArchive({ series: slug, page });
  const series = result.series.find((item) => item.slug === slug);
  return { result, series };
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps): Promise<Metadata> {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const page = positivePage(query.sayfa);
  const [{ series }, chrome, stats] = await Promise.all([
    seriesData(slug, page),
    getBlogChrome(),
    getBlogIndexStats(),
  ]);
  if (!series) return {};
  return buildBlogMetadata(chrome, {
    title: pagedTitle(series.seoTitle || series.title, page),
    description:
      series.seoDescription ||
      series.description ||
      `${series.title} öğrenme serisindeki tüm yazılar.`,
    canonical: pagedPath(`/blog/seri/${series.slug}`, page),
    index: hasIndexablePosts(stats.series[series.id]),
    image: series.coverImageUrl
      ? { url: series.coverImageUrl, alt: series.title }
      : undefined,
  });
}

export default async function BlogSeriesDetailPage({
  params,
  searchParams,
}: PageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const [{ result, series }, { settings }] = await Promise.all([
    seriesData(slug, positivePage(query.sayfa)),
    getBlogChrome(),
  ]);
  if (!series) return redirectOrNotFound(`/blog/seri/${slug}`);
  if (result.outOfRange) notFound();
  const description =
    series.description || `${series.title} öğrenme serisindeki tüm yazılar.`;
  const path = `/blog/seri/${series.slug}`;

  return (
    <>
      <BlogJsonLd
        data={itemListJsonLd(settings, {
          name: series.title,
          description,
          path: pagedPath(path, result.page),
          items: result.posts.map((post) =>
            blogPostListNode(post, settings.authorName),
          ),
          offset: (result.page - 1) * result.pageSize,
        })}
      />
      <BlogJsonLd
        data={breadcrumbJsonLd([
          { name: 'Blog', path: '/blog' },
          { name: 'Seriler', path: '/blog/seriler' },
          { name: series.title, path },
        ])}
      />
      <BlogArchiveView
        result={result}
        pathname={path}
        variant="series"
        title={series.title}
        description={description}
        parent={{ label: 'Seriler', href: '/blog/seriler' }}
        cover={series.coverImageUrl}
        illustration={SERIES_ILLUSTRATION}
        newsletter={settings.newsletter.enabled}
      />
    </>
  );
}
