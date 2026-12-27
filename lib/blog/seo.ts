import type { Metadata } from 'next';
import {
  absoluteUrl,
  authorNode,
  indexableImageUrl,
  personId,
  personNode,
} from '@/lib/seo';
import type {
  BlogChromeData,
  BlogPostSummary,
  BlogSettings,
  BlogTopicStats,
} from './types';

export function blogRobots(
  chrome: Pick<BlogChromeData, 'indexable'>,
  allowIndexing = true,
): Metadata['robots'] {
  const index = chrome.indexable && allowIndexing;
  // Tek bir sayfa dizin dışında kalsa da bağlantıları izlenebilir olmalı.
  const follow = chrome.indexable;
  return {
    index,
    follow,
    googleBot: {
      index,
      follow,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  };
}

interface BlogMetadataInput {
  title: string;
  /** Başlık şablonunu (`%s | Blog adı`) uygulama. */
  absoluteTitle?: boolean;
  description: string;
  /** Verilmezse sayfa canonical yayınlamaz (filtre ve arama sonuçları). */
  canonical?: string;
  index?: boolean;
  keywords?: string[];
  /**
   * `file`: rotanın kendi `opengraph-image` dosyası. Next, `images` anahtarı
   * `undefined` bile olsa dosyayı yok saydığı için anahtar hiç yazılmaz.
   */
  image?: { url: string; alt: string } | 'file';
  article?: {
    publishedTime?: string;
    modifiedTime?: string;
    authors: string[];
    section?: string;
    tags: string[];
  };
}

/**
 * Next, `openGraph`, `twitter` ve `alternates` alanlarını üst düzenle
 * birleştirmez, tümden değiştirir. Her blog sayfası bu yüzden tam seti üretir.
 */
export function buildBlogMetadata(
  chrome: Pick<BlogChromeData, 'settings' | 'indexable'>,
  input: BlogMetadataInput,
): Metadata {
  const { settings } = chrome;
  const { title, description, canonical, article } = input;
  const image = input.image ?? { url: '/og.png', alt: settings.siteName };
  const shared = {
    title,
    description,
    ...(image === 'file' ? {} : { images: [image] }),
  };
  const openGraph = {
    ...shared,
    url: canonical,
    siteName: settings.siteName,
    locale: 'tr_TR',
  };
  return {
    title: input.absoluteTitle ? { absolute: title } : title,
    description,
    keywords: input.keywords?.length ? input.keywords : undefined,
    alternates: {
      canonical,
      types: {
        'application/rss+xml': [
          { url: '/blog/feed.xml', title: settings.siteName },
        ],
      },
    },
    robots: blogRobots(chrome, input.index),
    openGraph: article
      ? { ...openGraph, type: 'article', ...article }
      : { ...openGraph, type: 'website' },
    twitter: { card: 'summary_large_image', ...shared },
  };
}

/** Sayfalanmış listenin her sayfası kendi adresini canonical gösterir. */
export function pagedPath(path: string, page: number): string {
  return page > 1 ? `${path}?sayfa=${page}` : path;
}

export function pagedTitle(title: string, page: number): string {
  return page > 1 ? `${title} – Sayfa ${page}` : title;
}

/** Yazısı olmayan konu sayfası dizine girmez; ilk yazıyla kendiliğinden açılır. */
export function hasIndexablePosts(stats?: BlogTopicStats): boolean {
  return Boolean(stats?.postCount);
}

export function blogPostListNode(post: BlogPostSummary, ownerName: string) {
  const url = absoluteUrl(`/blog/${post.slug}`);
  return {
    '@type': 'BlogPosting',
    '@id': `${url}#article`,
    headline: post.title,
    url,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt || post.publishedAt,
    image: indexableImageUrl(post.coverImageUrl) || `${url}/opengraph-image`,
    author: authorNode(post.authorName, ownerName),
  };
}

export function itemListJsonLd(
  settings: BlogSettings,
  input: {
    name: string;
    description: string;
    path: string;
    items: Array<Record<string, unknown>>;
    /** Sayfalamada ilk öğenin listedeki sırası (0 tabanlı). */
    offset?: number;
  },
) {
  const url = absoluteUrl(input.path);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${url}#page`,
        url,
        name: input.name,
        description: input.description,
        inLanguage: 'tr-TR',
        isPartOf: { '@id': `${absoluteUrl('/blog')}#blog` },
        mainEntity: input.items.length
          ? {
              '@type': 'ItemList',
              numberOfItems: input.items.length,
              itemListElement: input.items.map((item, index) => ({
                '@type': 'ListItem',
                position: (input.offset || 0) + index + 1,
                item,
              })),
            }
          : undefined,
      },
      {
        '@type': 'Blog',
        '@id': `${absoluteUrl('/blog')}#blog`,
        url: absoluteUrl('/blog'),
        name: settings.siteName,
        publisher: { '@id': personId() },
      },
      personNode(settings.authorName),
    ],
  };
}

export function breadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}
