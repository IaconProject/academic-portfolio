import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BlogArchiveView } from '@/components/blog/BlogArchiveView';
import { getBlogArchive, getBlogChrome } from '@/lib/blog/repository';
import {
  firstParam,
  positivePage,
  type BlogSearchParams,
} from '@/lib/blog/query';
import { buildBlogMetadata } from '@/lib/blog/seo';

export const revalidate = 60;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<BlogSearchParams>;
}): Promise<Metadata> {
  const params = await searchParams;
  const q = firstParam(params.q).trim();
  const chrome = await getBlogChrome();
  return buildBlogMetadata(chrome, {
    title: q ? `“${q}” arama sonuçları` : 'Blogda ara',
    description: `${chrome.settings.siteName} içinde başlık, kavram ve teknolojilere göre arama yapın.`,
    index: false,
  });
}

export default async function BlogSearchPage({
  searchParams,
}: {
  searchParams: Promise<BlogSearchParams>;
}) {
  const params = await searchParams;
  const q = firstParam(params.q).trim();
  const result = await getBlogArchive({
    q,
    category: firstParam(params.kategori),
    tag: firstParam(params.etiket),
    series: firstParam(params.seri),
    page: positivePage(params.sayfa),
  });
  if (result.outOfRange) notFound();
  const title = q ? `“${q}” için sonuçlar` : 'Blogda ara';
  const description = q
    ? `${result.total} yazı eşleşti. Sonuçları kategori, etiket veya seriye göre daraltabilirsiniz.`
    : 'Bir kavram, teknoloji veya soruyla başlayın; tüm kaynaklı yazılar içinde arayalım.';

  return (
    <BlogArchiveView
      result={result}
      pathname="/blog/ara"
      eyebrow="Tam metin arama"
      title={title}
      description={description}
    />
  );
}
