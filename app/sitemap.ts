import type { MetadataRoute } from 'next';
import {
  getAllPublishedBlogPosts,
  getBlogArchive,
  getBlogChrome,
  getBlogIndexStats,
  isIndexableBlogPost,
} from '@/lib/blog/repository';
import { hasIndexablePosts } from '@/lib/blog/seo';
import { getSeoExperienceData } from '@/lib/seo-repository';
import {
  absoluteUrl,
  findSeoPage,
  indexableImageUrl,
  isContentPublished,
  normalizeSeoSettings,
  projectSlug,
  publicationSlug,
} from '@/lib/seo';

// Neden `revalidate` değil: bkz. app/robots.ts. Veri okunamazsa hata yükselir
// ve 5xx döner; boş sitemap yayımlamak URL'lerin silindiği izlenimi verir.
export const dynamic = 'force-dynamic';

function latestDate(values: Array<string | undefined>) {
  const timestamps = values
    .filter(Boolean)
    .map((value) => new Date(value as string).getTime())
    .filter(Number.isFinite);
  return timestamps.length ? new Date(Math.max(...timestamps)) : undefined;
}

/** Next görsel adreslerini XML için kaçırmaz; sorgu dizgesindeki `&` bozulur. */
function sitemapImages(url?: string) {
  const image = indexableImageUrl(url);
  return image ? [image.replace(/&/g, '&amp;')] : undefined;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [data, blog] = await Promise.all([
    getSeoExperienceData(),
    getBlogChrome(),
  ]);
  const settings = normalizeSeoSettings(
    data.seoSettings,
    data.profile.fullName,
  );
  if (!settings.allowIndexing || !settings.sitemapConfig.enabled) return [];

  // `priority` ve `changefreq` yazılmaz: Google ikisini de yok sayar.
  const entries: MetadataRoute.Sitemap = [];
  const systemPages = [
    { routeKey: 'home', dates: [data.profile.updatedAt] },
    {
      routeKey: 'publications:index',
      dates: data.publications.map((item) => item.updatedAt),
    },
    {
      routeKey: 'projects:index',
      dates: data.projects.map((item) => item.updatedAt),
    },
  ];
  for (const { routeKey, dates } of systemPages) {
    const page = findSeoPage(data.seoPages, routeKey);
    if (!page.index || !page.includeInSitemap || page.canonicalOverride)
      continue;
    entries.push({
      url: absoluteUrl(page.path),
      lastModified: latestDate([page.updatedAt, ...dates]),
    });
  }

  const details = [
    ...(settings.sitemapConfig.includePublications
      ? data.publications.map((item) => ({
          item,
          routeKey: `publication:${item.id}`,
          path: `/yayinlar/${publicationSlug(item)}`,
        }))
      : []),
    ...(settings.sitemapConfig.includeProjects
      ? data.projects.map((item) => ({
          item,
          routeKey: `project:${item.id}`,
          path: `/projeler/${projectSlug(item)}`,
        }))
      : []),
  ];
  for (const { item, routeKey, path } of details) {
    if (
      (item.locale || 'tr') !== 'tr' ||
      !isContentPublished(item.detailStatus, item.publishedAt)
    ) {
      continue;
    }
    const page = findSeoPage(data.seoPages, routeKey, { path });
    if (!page.index || !page.includeInSitemap || page.canonicalOverride)
      continue;
    entries.push({
      url: absoluteUrl(path),
      lastModified: latestDate([item.updatedAt]),
      images: sitemapImages(item.coverImageUrl),
    });
  }

  if (settings.sitemapConfig.includeArticles && blog.indexable) {
    const [taxonomy, posts, stats] = await Promise.all([
      getBlogArchive({ pageSize: 3 }),
      getAllPublishedBlogPosts(),
      getBlogIndexStats(),
    ]);
    const latestPost = latestDate([stats.posts.lastModified]);
    entries.push({ url: absoluteUrl('/blog'), lastModified: latestPost });
    if (hasIndexablePosts(stats.posts)) {
      entries.push({
        url: absoluteUrl('/blog/arsiv'),
        lastModified: latestPost,
      });
    }

    const series = taxonomy.series.filter((item) =>
      hasIndexablePosts(stats.series[item.id]),
    );
    if (series.length) {
      entries.push({
        url: absoluteUrl('/blog/seriler'),
        lastModified: latestDate(
          series.map((item) => stats.series[item.id].lastModified),
        ),
      });
    }
    const topics = [
      ...taxonomy.categories.map((item) => ({
        path: `/blog/kategori/${item.slug}`,
        stats: stats.categories[item.id],
        cover: undefined,
      })),
      ...taxonomy.tags.map((item) => ({
        path: `/blog/etiket/${item.slug}`,
        stats: stats.tags[item.id],
        cover: undefined,
      })),
      ...series.map((item) => ({
        path: `/blog/seri/${item.slug}`,
        stats: stats.series[item.id],
        cover: item.coverImageUrl,
      })),
    ];
    for (const topic of topics) {
      if (!hasIndexablePosts(topic.stats)) continue;
      entries.push({
        url: absoluteUrl(topic.path),
        lastModified: latestDate([topic.stats.lastModified]),
        images: sitemapImages(topic.cover),
      });
    }

    for (const post of posts) {
      if (!isIndexableBlogPost(post)) continue;
      entries.push({
        url: absoluteUrl(`/blog/${post.slug}`),
        lastModified: latestDate([post.updatedAt, post.publishedAt]),
        images: sitemapImages(post.coverImageUrl),
      });
    }
  }

  for (const path of settings.sitemapConfig.additionalPaths) {
    if (path === '/yazilar' || path.startsWith('/yazilar/')) continue;
    entries.push({ url: absoluteUrl(path) });
  }

  return Array.from(
    new Map(entries.map((entry) => [entry.url, entry])).values(),
  );
}
