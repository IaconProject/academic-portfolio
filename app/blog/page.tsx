import type { Metadata } from 'next';
import { BlogHomeSections } from '@/components/blog/BlogHomeSections';
import { BlogJsonLd } from '@/components/blog/BlogJsonLd';
import { getBlogChrome, getBlogHomeData } from '@/lib/blog/repository';
import { blogPostListNode, buildBlogMetadata } from '@/lib/blog/seo';
import { absoluteUrl, personId, personNode } from '@/lib/seo';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const chrome = await getBlogChrome();
  return buildBlogMetadata(chrome, {
    title: chrome.settings.siteName,
    absoluteTitle: true,
    description: chrome.settings.description,
    canonical: '/blog',
  });
}

export default async function BlogHomePage() {
  const data = await getBlogHomeData();
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Blog',
        '@id': `${absoluteUrl('/blog')}#blog`,
        url: absoluteUrl('/blog'),
        name: data.settings.siteName,
        description: data.settings.description,
        inLanguage: 'tr-TR',
        isPartOf: { '@id': `${absoluteUrl('/')}#website` },
        publisher: { '@id': personId() },
        blogPost: data.latestPosts.length
          ? data.latestPosts
              .slice(0, 10)
              .map((post) => blogPostListNode(post, data.settings.authorName))
          : undefined,
      },
      personNode(data.settings.authorName),
    ],
  };

  return (
    <main id="blog-content" className="flex-1">
      <BlogJsonLd data={graph} />
      <BlogHomeSections data={data} />
    </main>
  );
}
