import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BlogArchiveView } from '@/components/blog/BlogArchiveView';
import { BlogJsonLd } from '@/components/blog/BlogJsonLd';
import { categoryIllustration } from '@/lib/blog/illustrations';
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

async function tagData(slug: string, page = 1) {
  const result = await getBlogArchive({ tag: slug, page });
  const tag = result.tags.find((item) => item.slug === slug);
  return { result, tag };
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps): Promise<Metadata> {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const page = positivePage(query.sayfa);
  const [{ tag }, chrome, stats] = await Promise.all([
    tagData(slug, page),
    getBlogChrome(),
    getBlogIndexStats(),
  ]);
  if (!tag) return {};
  return buildBlogMetadata(chrome, {
    title: pagedTitle(`${tag.name} yazıları`, page),
    description:
      tag.description || `${tag.name} etiketiyle yayınlanan tüm blog yazıları.`,
    canonical: pagedPath(`/blog/etiket/${tag.slug}`, page),
    index: hasIndexablePosts(stats.tags[tag.id]),
  });
}

export default async function BlogTagPage({ params, searchParams }: PageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const [{ result, tag }, { settings }] = await Promise.all([
    tagData(slug, positivePage(query.sayfa)),
    getBlogChrome(),
  ]);
  if (!tag) return redirectOrNotFound(`/blog/etiket/${slug}`);
  if (result.outOfRange) notFound();
  const description =
    tag.description ||
    `${tag.name} etiketiyle ilişkilendirilmiş teknik yazılar.`;
  const path = `/blog/etiket/${tag.slug}`;

  return (
    <>
      <BlogJsonLd
        data={itemListJsonLd(settings, {
          name: tag.name,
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
          { name: tag.name, path },
        ])}
      />
      <BlogArchiveView
        result={result}
        pathname={path}
        variant="topic"
        title={tag.name}
        description={description}
        parent={{ label: 'Yazı arşivi', href: '/blog/arsiv' }}
        illustration={categoryIllustration(tag.slug)}
        newsletter={settings.newsletter.enabled}
      />
    </>
  );
}
