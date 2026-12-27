import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BlogArchiveView } from '@/components/blog/BlogArchiveView';
import { BlogJsonLd } from '@/components/blog/BlogJsonLd';
import { SERIES_ILLUSTRATION } from '@/lib/blog/illustrations';
import {
  getBlogArchive,
  getBlogChrome,
  getBlogIndexStats,
} from '@/lib/blog/repository';
import {
  firstParam,
  positivePage,
  type BlogSearchParams,
} from '@/lib/blog/query';
import {
  blogPostListNode,
  buildBlogMetadata,
  hasIndexablePosts,
  itemListJsonLd,
  pagedPath,
  pagedTitle,
} from '@/lib/blog/seo';

export const revalidate = 300;

const PATH = '/blog/arsiv';

interface PageProps {
  searchParams: Promise<BlogSearchParams>;
}

function archiveQuery(params: BlogSearchParams) {
  return {
    q: firstParam(params.q).trim(),
    category: firstParam(params.kategori).trim(),
    tag: firstParam(params.etiket).trim(),
    series: firstParam(params.seri).trim(),
  };
}

export async function generateMetadata({
  searchParams,
}: PageProps): Promise<Metadata> {
  const params = await searchParams;
  const page = positivePage(params.sayfa);
  const filtered = Object.values(archiveQuery(params)).some(Boolean);
  const [chrome, stats] = await Promise.all([
    getBlogChrome(),
    getBlogIndexStats(),
  ]);
  return buildBlogMetadata(chrome, {
    title: pagedTitle('Yazı arşivi', page),
    description:
      'Blok zinciri, Bitcoin, kripto paralar ve yapay zekâ üzerine tüm kaynaklı yazıları arayın ve filtreleyin.',
    // Filtre birleşimleri sınırsızdır ve konu sayfalarını tekrarlar.
    canonical: filtered ? undefined : pagedPath(PATH, page),
    index: !filtered && hasIndexablePosts(stats.posts),
  });
}

export default async function BlogArchivePage({ searchParams }: PageProps) {
  const params = await searchParams;
  const [result, { settings }] = await Promise.all([
    getBlogArchive({
      ...archiveQuery(params),
      page: positivePage(params.sayfa),
    }),
    getBlogChrome(),
  ]);
  if (result.outOfRange) notFound();
  const description =
    'Teknik kavramları, konuları ve öğrenme serilerini tek arşivde keşfedin.';

  return (
    <>
      <BlogJsonLd
        data={itemListJsonLd(settings, {
          name: `${settings.siteName} yazı arşivi`,
          description,
          path: pagedPath(PATH, result.page),
          items: result.posts.map((post) =>
            blogPostListNode(post, settings.authorName),
          ),
          offset: (result.page - 1) * result.pageSize,
        })}
      />
      <BlogArchiveView
        result={result}
        pathname={PATH}
        variant="archive"
        title="Yazı arşivi"
        description={description}
        illustration={SERIES_ILLUSTRATION}
        newsletter={settings.newsletter.enabled}
      />
    </>
  );
}
