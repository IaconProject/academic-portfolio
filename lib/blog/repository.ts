import 'server-only';

import { unstable_cache } from 'next/cache';
import { cache } from 'react';
import { getSeoExperienceData } from '@/lib/seo-repository';
import {
  absoluteUrl,
  isContentPublished,
  normalizeSeoSettings,
} from '@/lib/seo';
import { safeHttpUrl } from '@/lib/url-security';
import { serverSupabase } from '@/lib/supabase/server';
import { assertRead, isMissingTableError } from '@/lib/supabase/read-errors';
import type {
  BlogArchiveQuery,
  BlogArchiveResult,
  BlogCategory,
  BlogChromeData,
  BlogHomeData,
  BlogHomeSection,
  BlogIndexStats,
  BlogNavigationItem,
  BlogPost,
  BlogPostSummary,
  BlogSeries,
  BlogSettings,
  BlogSource,
  BlogTag,
  BlogTopicStats,
} from './types';

/**
 * Arşiv, konu ve seri sayfaları istek anında üretilir; veri önbelleği olmadan
 * kısa bir veritabanı kesintisi doğrudan 500 olur. Yazma işlemleri bu etiketi
 * hemen geçersiz kılar (bkz. `revalidateBlogPublication`).
 */
const BLOG_CACHE = { revalidate: 300, tags: ['blog'] };

const POST_SUMMARY_SELECT = `
  id,
  slug,
  locale,
  title,
  subtitle,
  excerpt,
  status,
  author_name,
  cover_image_url,
  cover_image_alt,
  is_featured,
  is_pinned,
  allow_indexing,
  canonical_url,
  published_at,
  updated_at,
  reading_minutes,
  category:blog_categories(*),
  series:blog_series(*),
  cover_asset:blog_assets(id, object_path, alt_text)
`;

const DEFAULT_SETTINGS: BlogSettings = {
  siteName: 'Muhammed Akan Blog',
  tagline: 'Blok zinciri, kripto paralar ve yapay zekâyı temelden anlayın.',
  description:
    'Bitcoin, blok zinciri, kripto paralar, yapay zekâ ve bu alanların arkasındaki teknolojiler üzerine kaynaklı ve anlaşılır yazılar.',
  locale: 'tr',
  postsPerPage: 12,
  authorName: 'Muhammed Akan',
  authorBio: '',
  socialLinks: [],
  theme: { accent: 'amber', density: 'comfortable', radius: 'soft' },
  seo: { titleTemplate: '%s | Muhammed Akan Blog', indexing: true },
  newsletter: {
    enabled: true,
    doubleOptIn: true,
    consentVersion: '2026-08-24',
  },
};

const DEFAULT_NAVIGATION: BlogNavigationItem[] = [
  {
    id: 'default-blog',
    location: 'header',
    label: 'Blog',
    href: '/blog',
    openInNewTab: false,
    sortOrder: 10,
  },
  {
    id: 'default-archive',
    location: 'header',
    label: 'Arşiv',
    href: '/blog/arsiv',
    openInNewTab: false,
    sortOrder: 20,
  },
  {
    id: 'default-series',
    location: 'header',
    label: 'Seriler',
    href: '/blog/seriler',
    openInNewTab: false,
    sortOrder: 30,
  },
  {
    id: 'default-portfolio',
    location: 'header',
    label: 'Portfolyo',
    href: '/',
    openInNewTab: false,
    sortOrder: 40,
  },
  {
    id: 'default-privacy',
    location: 'footer',
    label: 'Gizlilik',
    href: '/gizlilik',
    openInNewTab: false,
    sortOrder: 10,
  },
  {
    id: 'default-rss',
    location: 'footer',
    label: 'RSS',
    href: '/blog/feed.xml',
    openInNewTab: false,
    sortOrder: 20,
  },
];

const DEFAULT_SECTIONS: BlogHomeSection[] = [
  {
    id: 'default-hero',
    sectionType: 'hero',
    internalName: 'Ana karşılama',
    heading: 'Teknolojiyi ezberlemeden anlayın',
    subheading:
      'Blok zinciri, Bitcoin, kripto paralar ve yapay zekânın nasıl çalıştığını kaynaklarıyla keşfedin.',
    sortOrder: 10,
    config: { showSearch: true, showTopics: true },
  },
  {
    id: 'default-featured',
    sectionType: 'featured_posts',
    internalName: 'Öne çıkan yazılar',
    heading: 'Öne çıkanlar',
    subheading: 'Editörün seçtiği başlangıç yazıları.',
    sortOrder: 20,
    config: { limit: 3, layout: 'editorial' },
  },
  {
    id: 'default-latest',
    sectionType: 'latest_posts',
    internalName: 'Son yazılar',
    heading: 'Yeni yayınlananlar',
    subheading: 'En güncel açıklamalar ve araştırma notları.',
    sortOrder: 30,
    config: { limit: 6 },
  },
  {
    id: 'default-categories',
    sectionType: 'category_grid',
    internalName: 'Konu haritası',
    heading: 'Konulara göre keşfet',
    subheading: 'İlgi alanınıza göre bir öğrenme yolu seçin.',
    sortOrder: 40,
    config: { limit: 6 },
  },
  {
    id: 'default-newsletter',
    sectionType: 'newsletter',
    internalName: 'Bülten çağrısı',
    heading: 'Yeni yazıları kaçırmayın',
    subheading: 'Yeni teknik incelemeler yayınlandığında e-posta alın.',
    sortOrder: 50,
    config: { variant: 'panel' },
  },
];

function record(value: unknown): Record<string, any> | undefined {
  if (Array.isArray(value)) return value[0] as Record<string, any> | undefined;
  if (value && typeof value === 'object') return value as Record<string, any>;
  return undefined;
}

function publicAssetUrl(objectPath?: string) {
  if (!objectPath || !serverSupabase) return '';
  return serverSupabase.storage.from('blog-media').getPublicUrl(objectPath).data
    .publicUrl;
}

function mapSettings(row?: Record<string, any>): BlogSettings {
  if (!row) return DEFAULT_SETTINGS;
  const socialLinks = Array.isArray(row.social_links)
    ? row.social_links.filter(
        (item: unknown) =>
          item &&
          typeof item === 'object' &&
          typeof (item as Record<string, unknown>).label === 'string' &&
          typeof (item as Record<string, unknown>).url === 'string',
      )
    : [];
  const newsletter =
    row.newsletter && typeof row.newsletter === 'object'
      ? row.newsletter
      : DEFAULT_SETTINGS.newsletter;

  return {
    siteName: row.site_name || DEFAULT_SETTINGS.siteName,
    tagline: row.tagline || DEFAULT_SETTINGS.tagline,
    description: row.description || DEFAULT_SETTINGS.description,
    locale: row.locale === 'en' ? 'en' : 'tr',
    postsPerPage: Number(row.posts_per_page) || DEFAULT_SETTINGS.postsPerPage,
    authorName: row.author_name || DEFAULT_SETTINGS.authorName,
    authorBio: row.author_bio || '',
    socialLinks,
    theme:
      row.theme && typeof row.theme === 'object'
        ? row.theme
        : DEFAULT_SETTINGS.theme,
    seo:
      row.seo && typeof row.seo === 'object' ? row.seo : DEFAULT_SETTINGS.seo,
    newsletter: {
      ...DEFAULT_SETTINGS.newsletter,
      ...newsletter,
      enabled: newsletter.enabled !== false,
      doubleOptIn: newsletter.doubleOptIn !== false,
      consentVersion:
        typeof newsletter.consentVersion === 'string'
          ? newsletter.consentVersion
          : DEFAULT_SETTINGS.newsletter.consentVersion,
    },
  };
}

function mapNavigation(row: Record<string, any>): BlogNavigationItem {
  return {
    id: row.id,
    location:
      row.location === 'legal'
        ? 'legal'
        : row.location === 'footer'
          ? 'footer'
          : 'header',
    parentId: row.parent_id || undefined,
    label: row.label,
    href: row.href,
    openInNewTab: row.open_in_new_tab ?? false,
    sortOrder: row.sort_order ?? 0,
  };
}

function mapCategory(row?: Record<string, any>): BlogCategory | undefined {
  if (!row?.id || !row.slug || !row.name) return undefined;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description || '',
    color: row.color || 'amber',
    icon: row.icon || 'folder',
    seoTitle: row.seo_title || undefined,
    seoDescription: row.seo_description || undefined,
    sortOrder: row.sort_order ?? 0,
  };
}

function mapTag(row?: Record<string, any>): BlogTag | undefined {
  if (!row?.id || !row.slug || !row.name) return undefined;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description || '',
  };
}

function mapSeries(row?: Record<string, any>): BlogSeries | undefined {
  if (!row?.id || !row.slug || !row.title) return undefined;
  const coverAsset = record(row.cover_asset);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description || '',
    coverImageUrl: publicAssetUrl(coverAsset?.object_path) || undefined,
    seoTitle: row.seo_title || undefined,
    seoDescription: row.seo_description || undefined,
    sortOrder: row.sort_order ?? 0,
    postCount: typeof row.post_count === 'number' ? row.post_count : undefined,
  };
}

function mapSummary(row: Record<string, any>): BlogPostSummary {
  const coverAsset = record(row.cover_asset);
  const tagLinks = Array.isArray(row.blog_post_tags) ? row.blog_post_tags : [];
  const tags = tagLinks
    .map((link: unknown) => mapTag(record(record(link)?.tag)))
    .filter((tag: BlogTag | undefined): tag is BlogTag => Boolean(tag));

  return {
    id: row.id,
    slug: row.slug,
    locale: row.locale === 'en' ? 'en' : 'tr',
    title: row.title,
    subtitle: row.subtitle || '',
    excerpt: row.excerpt || '',
    status: row.status || 'draft',
    authorName: row.author_name || DEFAULT_SETTINGS.authorName,
    coverImageUrl:
      publicAssetUrl(coverAsset?.object_path) || row.cover_image_url || '',
    coverImageAlt:
      coverAsset?.alt_text || row.cover_image_alt || row.title || '',
    category: mapCategory(record(row.category)),
    series: mapSeries(record(row.series)),
    tags,
    isFeatured: row.is_featured ?? false,
    isPinned: row.is_pinned ?? false,
    allowIndexing: row.allow_indexing ?? true,
    canonicalUrl: row.canonical_url || undefined,
    publishedAt: row.published_at || undefined,
    updatedAt: row.updated_at || undefined,
    readingMinutes: Math.max(1, Number(row.reading_minutes) || 1),
  };
}

function mapHomeSection(row: Record<string, any>): BlogHomeSection {
  return {
    id: row.id,
    sectionType: row.section_type,
    internalName: row.internal_name,
    heading: row.heading || '',
    subheading: row.subheading || '',
    sortOrder: row.sort_order ?? 0,
    config: row.config && typeof row.config === 'object' ? row.config : {},
  };
}

function publishedArticles(
  articles: Awaited<ReturnType<typeof getSeoExperienceData>>['articles'],
) {
  return (articles || []).filter(
    (item) =>
      item.locale === 'tr' && isContentPublished(item.status, item.publishedAt),
  );
}

function mapLegacySummary(
  item: NonNullable<
    Awaited<ReturnType<typeof getSeoExperienceData>>['articles']
  >[number],
): BlogPostSummary {
  return {
    id: item.id,
    slug: item.slug,
    locale: item.locale,
    title: item.title,
    subtitle: '',
    excerpt: item.excerpt || '',
    status: item.status === 'scheduled' ? 'scheduled' : 'published',
    authorName: item.authorName || DEFAULT_SETTINGS.authorName,
    coverImageUrl: item.coverImageUrl || '',
    coverImageAlt: item.coverImageAlt || item.title,
    tags: [],
    isFeatured: item.isFeatured ?? false,
    isPinned: false,
    allowIndexing: true,
    publishedAt: item.publishedAt,
    updatedAt: item.updatedAt,
    readingMinutes: Math.max(
      1,
      Math.ceil(
        (item.content || '').trim().split(/\s+/).filter(Boolean).length / 200,
      ),
    ),
  };
}

async function legacyPosts(): Promise<BlogPostSummary[]> {
  const data = await getSeoExperienceData();
  return publishedArticles(data.articles).map(mapLegacySummary);
}

/**
 * Blog tabloları yoksa eski `articles` kaynağına düşülür. Bu, migration'ların
 * uygulanmadığı anlamına gelir; sessiz kalırsa panelde kaydedilen yazıların
 * neden görünmediği anlaşılmaz.
 */
function blogTablesMissing(error: unknown): boolean {
  if (!isMissingTableError(error)) return false;
  console.error(
    'Blog tabloları bulunamadı; supabase/migrations altındaki blog migration dosyaları uygulanmalı.',
  );
  return true;
}

async function siteAllowsIndexing(): Promise<boolean> {
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') {
    return false;
  }
  const data = await getSeoExperienceData();
  return normalizeSeoSettings(data.seoSettings, data.profile.fullName)
    .allowIndexing;
}

async function legacyChrome(): Promise<BlogChromeData> {
  const [data, indexable] = await Promise.all([
    getSeoExperienceData(),
    siteAllowsIndexing(),
  ]);
  const seo = normalizeSeoSettings(data.seoSettings, data.profile.fullName);
  return {
    settings: { ...DEFAULT_SETTINGS, authorName: seo.authorName },
    indexable,
    navigation: DEFAULT_NAVIGATION,
  };
}

/** `null`: blog tabloları henüz yok. */
const readChrome = unstable_cache(
  async (): Promise<Omit<BlogChromeData, 'indexable'> | null> => {
    const [settingsResult, navigationResult] = await Promise.all([
      serverSupabase!
        .from('blog_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle(),
      serverSupabase!
        .from('blog_navigation_items')
        .select('*')
        .eq('is_visible', true)
        .order('sort_order'),
    ]);
    const error = settingsResult.error || navigationResult.error;
    if (blogTablesMissing(error)) return null;
    assertRead(error, 'blog_settings');
    return {
      settings: mapSettings(settingsResult.data || undefined),
      navigation: navigationResult.data?.length
        ? navigationResult.data.map(mapNavigation)
        : DEFAULT_NAVIGATION,
    };
  },
  ['blog-chrome-v1'],
  BLOG_CACHE,
);

/** Blog migration'ları uygulanmış mı? SEO denetimi bunu panelde gösterir. */
export async function isBlogStorageReady(): Promise<boolean> {
  return Boolean(serverSupabase && (await readChrome()));
}

export const getBlogChrome = cache(async (): Promise<BlogChromeData> => {
  if (!serverSupabase) return legacyChrome();
  const [chrome, siteIndexable] = await Promise.all([
    readChrome(),
    siteAllowsIndexing(),
  ]);
  if (!chrome) return legacyChrome();
  return {
    ...chrome,
    indexable: siteIndexable && chrome.settings.seo.indexing !== false,
  };
});

const fetchTaxonomy = unstable_cache(
  async () => {
    const [categoriesResult, tagsResult, seriesResult] = await Promise.all([
      serverSupabase!
        .from('blog_categories')
        .select('*')
        .eq('is_active', true)
        .order('sort_order'),
      serverSupabase!
        .from('blog_tags')
        .select('*')
        .eq('is_active', true)
        .order('name'),
      serverSupabase!
        .from('blog_series')
        .select('*, cover_asset:blog_assets(object_path)')
        .eq('is_active', true)
        .order('sort_order'),
    ]);

    const error =
      categoriesResult.error || tagsResult.error || seriesResult.error;
    if (isMissingTableError(error)) {
      return { categories: [], tags: [], series: [] };
    }
    assertRead(error, 'blog taksonomisi');
    return {
      categories: (categoriesResult.data || [])
        .map(mapCategory)
        .filter((item): item is BlogCategory => Boolean(item)),
      tags: (tagsResult.data || [])
        .map(mapTag)
        .filter((item): item is BlogTag => Boolean(item)),
      series: (seriesResult.data || [])
        .map(mapSeries)
        .filter((item): item is BlogSeries => Boolean(item)),
    };
  },
  ['blog-taxonomy-v1'],
  BLOG_CACHE,
);

function addTopicPost(
  topics: Record<string, BlogTopicStats>,
  id: string | null | undefined,
  modified?: string,
) {
  if (!id) return;
  const topic = (topics[id] ||= { postCount: 0 });
  topic.postCount += 1;
  if (modified && (!topic.lastModified || modified > topic.lastModified)) {
    topic.lastModified = modified;
  }
}

const readTagLinks = unstable_cache(
  async (): Promise<Array<{ post_id: string; tag_id: string }>> => {
    const { data, error } = await serverSupabase!
      .from('blog_post_tags')
      .select('post_id, tag_id');
    if (!isMissingTableError(error)) assertRead(error, 'blog_post_tags');
    return data || [];
  },
  ['blog-tag-links-v1'],
  BLOG_CACHE,
);

/**
 * Konu sayfalarının kaç indekslenebilir yazısı olduğunu ve en son ne zaman
 * değiştiğini verir. Boş konular dizin dışında kalır, ilk yazıyla açılır.
 */
export const getBlogIndexStats = cache(async (): Promise<BlogIndexStats> => {
  const stats: BlogIndexStats = {
    posts: { postCount: 0 },
    categories: {},
    tags: {},
    series: {},
  };
  const [posts, tagLinks] = await Promise.all([
    getAllPublishedBlogPosts(),
    serverSupabase ? readTagLinks() : [],
  ]);
  const tagsByPost = new Map<string, string[]>();
  for (const link of tagLinks) {
    tagsByPost.set(link.post_id, [
      ...(tagsByPost.get(link.post_id) || []),
      link.tag_id,
    ]);
  }
  for (const post of posts) {
    if (!isIndexableBlogPost(post)) continue;
    const modified = post.updatedAt || post.publishedAt;
    addTopicPost({ all: stats.posts }, 'all', modified);
    addTopicPost(stats.categories, post.category?.id, modified);
    addTopicPost(stats.series, post.series?.id, modified);
    for (const tagId of tagsByPost.get(post.id) || []) {
      addTopicPost(stats.tags, tagId, modified);
    }
  }
  return stats;
});

/** Dizine kendi adresiyle girebilen yazı: izinli ve aslı bu sitede. */
export function isIndexableBlogPost(post: BlogPostSummary): boolean {
  if (!post.allowIndexing) return false;
  const canonical = safeHttpUrl(post.canonicalUrl);
  return !canonical || canonical === absoluteUrl(`/blog/${post.slug}`);
}

/** En az bir yazısı yayında olan konu ve seriler; ötekilerin sayfası boştur. */
export async function getPublishedTopics() {
  const posts = await getAllPublishedBlogPosts();
  return {
    categories: new Set(posts.map((post) => post.category?.id)),
    series: new Set(posts.map((post) => post.series?.id)),
  };
}

/** Sabitlenen yazılar üstte, ötekiler yeniden eskiye. */
function publicPostQuery(limit: number) {
  const now = new Date().toISOString();
  return serverSupabase!
    .from('blog_posts')
    .select(POST_SUMMARY_SELECT)
    .eq('locale', 'tr')
    .or(`status.eq.published,and(status.eq.scheduled,scheduled_for.lte.${now})`)
    .lte('published_at', now)
    .order('is_pinned', { ascending: false })
    .order('published_at', { ascending: false })
    .limit(limit);
}

/** Öne çıkanlar eski de olabilir; son yazılar listesinden süzülemez. */
function featuredPostQuery(limit: number) {
  const now = new Date().toISOString();
  return serverSupabase!
    .from('blog_posts')
    .select(POST_SUMMARY_SELECT)
    .eq('locale', 'tr')
    .eq('is_featured', true)
    .or(`status.eq.published,and(status.eq.scheduled,scheduled_for.lte.${now})`)
    .lte('published_at', now)
    .order('sort_order', { ascending: true })
    .order('published_at', { ascending: false })
    .limit(limit);
}

const readHome = unstable_cache(
  async (): Promise<{
    sections: BlogHomeSection[];
    posts: BlogPostSummary[];
    featured: BlogPostSummary[];
  } | null> => {
    const [sectionsResult, postsResult, featuredResult] = await Promise.all([
      serverSupabase!
        .from('blog_home_sections')
        .select('*')
        .eq('is_enabled', true)
        .order('sort_order'),
      publicPostQuery(18),
      featuredPostQuery(6),
    ]);
    const error =
      sectionsResult.error || postsResult.error || featuredResult.error;
    if (isMissingTableError(error)) return null;
    assertRead(error, 'blog ana sayfası');
    return {
      sections: sectionsResult.data?.length
        ? sectionsResult.data.map(mapHomeSection)
        : DEFAULT_SECTIONS,
      posts: (postsResult.data || []).map(mapSummary),
      featured: (featuredResult.data || []).map(mapSummary),
    };
  },
  ['blog-home-v2'],
  BLOG_CACHE,
);

export const getBlogHomeData = cache(async (): Promise<BlogHomeData> => {
  const legacyHome = async (): Promise<BlogHomeData> => {
    const [chrome, posts] = await Promise.all([getBlogChrome(), legacyPosts()]);
    return {
      ...chrome,
      sections: DEFAULT_SECTIONS,
      featuredPosts: posts.filter((post) => post.isFeatured).slice(0, 3),
      latestPosts: posts.slice(0, 6),
      categories: [],
      series: [],
    };
  };
  if (!serverSupabase) return legacyHome();

  const [chrome, home, taxonomy] = await Promise.all([
    getBlogChrome(),
    readHome(),
    fetchTaxonomy(),
  ]);
  if (!home) return legacyHome();
  return {
    ...chrome,
    sections: home.sections,
    featuredPosts: home.featured,
    latestPosts: home.posts,
    ...taxonomy,
  };
});

interface ArchivePageFilter {
  q: string;
  categoryId: string;
  seriesId: string;
  tagId: string;
  page: number;
  pageSize: number;
}

interface ArchivePage {
  posts: BlogPostSummary[];
  total: number;
  pastEnd: boolean;
}

/** `null`: blog tabloları henüz yok. */
async function queryArchivePage({
  q,
  categoryId,
  seriesId,
  tagId,
  page,
  pageSize,
}: ArchivePageFilter): Promise<ArchivePage | null> {
  const now = new Date().toISOString();
  let query = serverSupabase!
    .from('blog_posts')
    .select(POST_SUMMARY_SELECT, { count: 'exact' })
    .eq('locale', 'tr')
    .or(`status.eq.published,and(status.eq.scheduled,scheduled_for.lte.${now})`)
    .lte('published_at', now);
  if (q) {
    query = query.textSearch('search_vector', q, {
      config: 'turkish',
      type: 'websearch',
    });
  }
  if (categoryId) query = query.eq('category_id', categoryId);
  if (seriesId) query = query.eq('series_id', seriesId);
  if (tagId) {
    const postIds = (await readTagLinks())
      .filter((link) => link.tag_id === tagId)
      .map((link) => link.post_id);
    if (!postIds.length) return { posts: [], total: 0, pastEnd: false };
    query = query.in('id', postIds);
  }

  // Seri bir okuma sırasıdır; diğer listeler sabitlenenler + tarih sırası.
  query = seriesId
    ? query
        .order('series_order', { ascending: true, nullsFirst: false })
        .order('published_at', { ascending: true })
    : query
        .order('is_pinned', { ascending: false })
        .order('published_at', { ascending: false });

  const from = (page - 1) * pageSize;
  const result = await query.range(from, from + pageSize - 1);
  if (isMissingTableError(result.error)) return null;
  // PostgREST, toplamın ötesindeki aralığı hata olarak bildirir.
  const pastEnd = result.error?.code === 'PGRST103';
  if (!pastEnd) assertRead(result.error, 'blog_posts');
  return {
    posts: (result.data || []).map(mapSummary),
    total: result.count ?? 0,
    pastEnd,
  };
}

const readArchivePage = unstable_cache(
  queryArchivePage,
  ['blog-archive-v2'],
  BLOG_CACHE,
);

export const getBlogArchive = cache(
  async (input: BlogArchiveQuery = {}): Promise<BlogArchiveResult> => {
    const chrome = await getBlogChrome();
    const q = (input.q || '').trim().slice(0, 120);
    const category = (input.category || '').trim().slice(0, 100);
    const tag = (input.tag || '').trim().slice(0, 100);
    const series = (input.series || '').trim().slice(0, 100);
    const pageSize = Math.min(
      48,
      Math.max(3, Number(input.pageSize) || chrome.settings.postsPerPage),
    );
    const page = Math.max(1, Number(input.page) || 1);
    const base = { query: { q, category, tag, series }, page, pageSize };

    const taxonomy = serverSupabase
      ? await fetchTaxonomy()
      : { categories: [], tags: [], series: [] };
    const categoryId =
      taxonomy.categories.find((item) => item.slug === category)?.id || '';
    const seriesId =
      taxonomy.series.find((item) => item.slug === series)?.id || '';
    const tagId = taxonomy.tags.find((item) => item.slug === tag)?.id || '';

    let result: ArchivePage | null = null;
    if (serverSupabase) {
      if (
        (category && !categoryId) ||
        (series && !seriesId) ||
        (tag && !tagId)
      ) {
        result = { posts: [], total: 0, pastEnd: false };
      } else {
        const filter = { q, categoryId, seriesId, tagId, page, pageSize };
        // Serbest metin aramaları önbelleği sınırsız anahtarla doldurmasın.
        result = await (q ? queryArchivePage(filter) : readArchivePage(filter));
      }
    }
    if (!result) {
      const needle = q.toLocaleLowerCase('tr');
      const posts = (await legacyPosts()).filter(
        (post) =>
          !needle ||
          `${post.title} ${post.excerpt}`
            .toLocaleLowerCase('tr')
            .includes(needle),
      );
      result = {
        posts: posts.slice((page - 1) * pageSize, page * pageSize),
        total: posts.length,
        pastEnd: false,
      };
    }

    const totalPages = Math.max(1, Math.ceil(result.total / pageSize));
    return {
      ...base,
      ...taxonomy,
      posts: result.posts,
      total: result.total,
      totalPages,
      outOfRange: result.pastEnd || page > totalPages,
    };
  },
);

function mapSource(row: Record<string, any>): BlogSource {
  return {
    id: row.id,
    citationKey: row.citation_key,
    title: row.title,
    authors: row.authors || [],
    publisher: row.publisher || '',
    publicationYear: row.publication_year || undefined,
    url: row.url || undefined,
    doi: row.doi || undefined,
    accessedAt: row.accessed_at || undefined,
    sortOrder: row.sort_order ?? 0,
  };
}

async function legacyPost(slug: string): Promise<BlogPost | null> {
  const legacy = await getSeoExperienceData();
  const item = publishedArticles(legacy.articles).find(
    (article) => article.slug === slug,
  );
  if (!item) return null;
  const summary = mapLegacySummary(item);
  return {
    ...summary,
    contentJson: { type: 'doc', content: [] },
    contentHtml: '',
    contentText: item.content || '',
    tableOfContents: [],
    relatedKeywords: item.relatedKeywords || [],
    sources: (item.references || []).map((reference, index) => ({
      id: `legacy-${index}`,
      citationKey: `legacy-${index + 1}`,
      title: reference,
      authors: [],
      publisher: '',
      url: reference.startsWith('http') ? reference : undefined,
      sortOrder: index,
    })),
    relatedPosts: [],
    wordCount: (item.content || '').split(/\s+/).filter(Boolean).length,
  };
}

type PostRead = { missing: true } | { missing?: false; post: BlogPost | null };

async function queryPost(slug: string): Promise<PostRead> {
  const now = new Date().toISOString();
  const result = await serverSupabase!
    .from('blog_posts')
    .select(
      `${POST_SUMMARY_SELECT}, content_json, content_html, content_text, table_of_contents, seo_title, seo_description, focus_keyword, related_keywords, word_count, category_id`,
    )
    .eq('locale', 'tr')
    .eq('slug', slug)
    .or(`status.eq.published,and(status.eq.scheduled,scheduled_for.lte.${now})`)
    .lte('published_at', now)
    .maybeSingle();
  if (isMissingTableError(result.error)) return { missing: true };
  assertRead(result.error, 'blog_posts');
  if (!result.data) return { post: null };

  const row = result.data as Record<string, any>;
  const seriesRow = record(row.series);
  const [sourcesResult, tagsResult, relatedResult, seriesResult] =
    await Promise.all([
    serverSupabase!
      .from('blog_post_sources')
      .select('*')
      .eq('post_id', row.id)
      .order('sort_order'),
    serverSupabase!
      .from('blog_post_tags')
      .select('tag:blog_tags(*)')
      .eq('post_id', row.id),
    row.category_id
      ? serverSupabase!
          .from('blog_posts')
          .select(POST_SUMMARY_SELECT)
          .eq('category_id', row.category_id)
          .neq('id', row.id)
          .eq('locale', 'tr')
          .or(
            `status.eq.published,and(status.eq.scheduled,scheduled_for.lte.${now})`,
          )
          .lte('published_at', now)
          .order('published_at', { ascending: false })
          .limit(3)
      : Promise.resolve({ data: [], error: null }),
    seriesRow?.is_active
      ? serverSupabase!
          .from('blog_posts')
          .select(POST_SUMMARY_SELECT)
          .eq('series_id', seriesRow.id)
          .eq('locale', 'tr')
          .or(
            `status.eq.published,and(status.eq.scheduled,scheduled_for.lte.${now})`,
          )
          .lte('published_at', now)
          .order('series_order', { ascending: true, nullsFirst: false })
          .order('published_at', { ascending: true })
      : Promise.resolve({ data: [], error: null }),
  ]);

  assertRead(
    sourcesResult.error ||
      tagsResult.error ||
      relatedResult.error ||
      seriesResult.error,
    'blog yazısı ilişkileri',
  );

  const summary = mapSummary({
    ...row,
    blog_post_tags: tagsResult.data || [],
  });
  const relatedPosts = (relatedResult.data || []).map(mapSummary);
  if (relatedPosts.length < 3) {
    // Konuda yeterli yazı yoksa liste en yeni yazılarla tamamlanır.
    const recentResult = await serverSupabase!
      .from('blog_posts')
      .select(POST_SUMMARY_SELECT)
      .eq('locale', 'tr')
      .or(
        `status.eq.published,and(status.eq.scheduled,scheduled_for.lte.${now})`,
      )
      .lte('published_at', now)
      .order('published_at', { ascending: false })
      // Yazının kendisi ve konudan gelen en çok iki yazı elenebilir.
      .limit(6);
    assertRead(recentResult.error, 'blog yazısı ilişkileri');
    const known = new Set([row.id, ...relatedPosts.map((item) => item.id)]);
    relatedPosts.push(
      ...(recentResult.data || [])
        .map(mapSummary)
        .filter((item) => !known.has(item.id))
        .slice(0, 3 - relatedPosts.length),
    );
  }

  const seriesPosts = (seriesResult.data || []).map(mapSummary);
  const seriesIndex = seriesPosts.findIndex((item) => item.id === row.id);
  const post: BlogPost = {
    ...summary,
    seriesPosition:
      seriesIndex >= 0
        ? {
            position: seriesIndex + 1,
            total: seriesPosts.length,
            previous: seriesPosts[seriesIndex - 1],
            next: seriesPosts[seriesIndex + 1],
          }
        : undefined,
    contentJson:
      row.content_json && typeof row.content_json === 'object'
        ? row.content_json
        : { type: 'doc', content: [] },
    contentHtml: row.content_html || '',
    contentText: row.content_text || '',
    tableOfContents: Array.isArray(row.table_of_contents)
      ? row.table_of_contents
      : [],
    seoTitle: row.seo_title || undefined,
    seoDescription: row.seo_description || undefined,
    focusKeyword: row.focus_keyword || undefined,
    relatedKeywords: row.related_keywords || [],
    sources: (sourcesResult.data || []).map(mapSource),
    relatedPosts,
    wordCount: Number(row.word_count) || 0,
  };
  return { post };
}

const readPost = unstable_cache(queryPost, ['blog-post-v2'], BLOG_CACHE);

export const getBlogPostBySlug = cache(
  async (slug: string): Promise<BlogPost | null> => {
    if (!serverSupabase) return legacyPost(slug);
    const result = await readPost(slug);
    return result.missing ? legacyPost(slug) : result.post;
  },
);

export const getAllPublishedBlogPosts = cache(async () => {
  const archive = await getBlogArchive({ page: 1, pageSize: 48 });
  if (archive.total <= 48 || !serverSupabase) return archive.posts;

  const pages = [archive.posts];
  for (let page = 2; page <= Math.ceil(archive.total / 48); page += 1) {
    const result = await getBlogArchive({ page, pageSize: 48 });
    pages.push(result.posts);
  }
  return pages.flat();
});
