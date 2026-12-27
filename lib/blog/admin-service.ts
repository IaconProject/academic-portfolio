import 'server-only';

import type { BlogIdentity } from '@/lib/blog-auth';
import { prepareBlogDocument } from './document';
import type { BlogPostInput } from './admin-schema';

/**
 * Herkese açık sorgular `published_at <= now()` ister. Zamanlanmış yazının
 * yayın anı `scheduled_for`'dur; zamanlamadan vazgeçilip yayınlanan yazıda ise
 * ileri tarih kalırsa panel "yayında" derken sayfa 404 döner.
 */
export function resolvePublishedAt(
  input: Pick<BlogPostInput, 'status' | 'publishedAt' | 'scheduledFor'>,
  now = new Date()
): string {
  if (input.status === 'scheduled') return input.scheduledFor || '';
  const publishedAt = input.publishedAt || '';
  if (!publishedAt || new Date(publishedAt) <= now) return publishedAt;
  return input.status === 'published' ? now.toISOString() : '';
}

/** Yazı şu an ziyaretçiye açıksa adresini, değilse `undefined` döner. */
export async function publishedPostPath(
  identity: BlogIdentity,
  id: string
): Promise<string | undefined> {
  const { data, error } = await identity.client
    .from('blog_posts')
    .select('slug, status, scheduled_for')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  const live =
    data?.status === 'published' ||
    (data?.status === 'scheduled' &&
      Boolean(data.scheduled_for) &&
      new Date(data.scheduled_for) <= new Date());
  return data && live ? `/blog/${data.slug}` : undefined;
}

export async function persistBlogPost(
  identity: BlogIdentity,
  input: BlogPostInput,
  forcedId?: string
) {
  const prepared = prepareBlogDocument(input.contentHtml);
  const payload = {
    id: forcedId || input.id || '',
    locale: input.locale,
    slug: input.slug,
    title: input.title,
    subtitle: input.subtitle,
    excerpt: input.excerpt,
    content_json: input.contentJson,
    content_html: prepared.html,
    content_text: prepared.text,
    table_of_contents: prepared.tableOfContents,
    status: input.status,
    author_name: input.authorName,
    category_id: input.categoryId || '',
    series_id: input.seriesId || '',
    series_order: input.seriesOrder ?? '',
    cover_asset_id: input.coverAssetId || '',
    cover_image_url: input.coverImageUrl,
    cover_image_alt: input.coverImageAlt,
    canonical_url: input.canonicalUrl,
    seo_title: input.seoTitle,
    seo_description: input.seoDescription,
    focus_keyword: input.focusKeyword,
    related_keywords: input.relatedKeywords,
    tag_ids: input.tagIds,
    sources: input.sources.map((source, index) => ({
      citation_key: source.citationKey || `kaynak-${index + 1}`,
      title: source.title,
      authors: source.authors,
      publisher: source.publisher,
      publication_year: source.publicationYear ?? '',
      url: source.url,
      doi: source.doi,
      accessed_at: source.accessedAt,
      sort_order: index,
    })),
    is_featured: input.isFeatured,
    is_pinned: input.isPinned,
    sort_order: input.sortOrder,
    allow_indexing: input.allowIndexing,
    word_count: prepared.wordCount,
    reading_minutes: prepared.readingMinutes,
    published_at: resolvePublishedAt(input),
    scheduled_for: input.scheduledFor || '',
    change_summary: input.changeSummary,
  };

  const { data, error } = await identity.client.rpc('save_blog_post', {
    payload,
  });
  if (error) throw error;
  return {
    id: data as string,
    wordCount: prepared.wordCount,
    readingMinutes: prepared.readingMinutes,
    tableOfContents: prepared.tableOfContents,
  };
}
