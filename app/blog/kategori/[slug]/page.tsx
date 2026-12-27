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

async function categoryData(slug: string, page = 1) {
  const result = await getBlogArchive({ category: slug, page });
  const category = result.categories.find((item) => item.slug === slug);
  return { result, category };
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps): Promise<Metadata> {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const page = positivePage(query.sayfa);
  const [{ category }, chrome, stats] = await Promise.all([
    categoryData(slug, page),
    getBlogChrome(),
    getBlogIndexStats(),
  ]);
  if (!category) return {};
  return buildBlogMetadata(chrome, {
    title: pagedTitle(category.seoTitle || category.name, page),
    description:
      category.seoDescription ||
      category.description ||
      `${category.name} konusundaki kaynaklı teknoloji yazıları.`,
    canonical: pagedPath(`/blog/kategori/${category.slug}`, page),
    index: hasIndexablePosts(stats.categories[category.id]),
  });
}

export default async function BlogCategoryPage({
  params,
  searchParams,
}: PageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const [{ result, category }, { settings }] = await Promise.all([
    categoryData(slug, positivePage(query.sayfa)),
    getBlogChrome(),
  ]);
  if (!category) return redirectOrNotFound(`/blog/kategori/${slug}`);
  if (result.outOfRange) notFound();
  const description =
    category.description ||
    `${category.name} alanındaki kavramları ve teknolojileri temelden açıklayan yazılar.`;
  const path = `/blog/kategori/${category.slug}`;

  return (
    <>
      <BlogJsonLd
        data={itemListJsonLd(settings, {
          name: category.name,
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
          { name: category.name, path },
        ])}
      />
      <BlogArchiveView
        result={result}
        pathname={path}
        variant="topic"
        title={category.name}
        description={description}
        parent={{ label: 'Yazı arşivi', href: '/blog/arsiv' }}
        illustration={categoryIllustration(category.slug)}
        newsletter={settings.newsletter.enabled}
      />
    </>
  );
}
