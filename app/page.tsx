import type { Metadata } from 'next';
import { PortfolioClientView } from '@/components/public/PortfolioClientView';
import { getBlogArchive } from '@/lib/blog/repository';
import { buildSeoMetadata } from '@/lib/seo-metadata';
import { getSeoExperienceData } from '@/lib/seo-repository';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const data = await getSeoExperienceData();
  const metadata = buildSeoMetadata({ data, routeKey: 'home', path: '/' });
  return {
    ...metadata,
    alternates: {
      ...metadata.alternates,
      types: { 'application/rss+xml': '/blog/feed.xml' },
    },
  };
}

export default async function PublicPortfolioPage() {
  const [data, blog] = await Promise.all([
    getSeoExperienceData(),
    getBlogArchive({ pageSize: 3 }),
  ]);

  return <PortfolioClientView initialData={data} blogPostCount={blog.total} />;
}
