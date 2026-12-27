import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('../lib/supabase/server', () => ({
  serverSupabase: null,
  isServerSupabaseConfigured: false,
}));

import { blogPostInputSchema } from '../lib/blog/admin-schema';
import { resolvePublishedAt } from '../lib/blog/admin-service';
import { renderBlogContentHtml } from '../lib/blog/content';
import { prepareBlogDocument } from '../lib/blog/document';
import { renderBlogMath } from '../lib/blog/math';
import {
  blogRobots,
  buildBlogMetadata,
  hasIndexablePosts,
  itemListJsonLd,
  pagedPath,
} from '../lib/blog/seo';
import type { BlogSettings } from '../lib/blog/types';

const settings = {
  siteName: 'Örnek Blog',
  description: 'Açıklama',
  authorName: 'Muhammed Akan',
} as BlogSettings;
const chrome = { settings, indexable: true };

beforeEach(() => {
  process.env.SITE_URL = 'https://www.muhammedakan.com';
});

describe('blog metadata', () => {
  it('kendi OG görseli olan yazıda images anahtarını hiç yazmaz', () => {
    // Next, değeri undefined olsa da anahtarı görünce opengraph-image
    // dosyasını yok sayar.
    const metadata = buildBlogMetadata(chrome, {
      title: 'Yazı',
      description: 'Özet',
      canonical: '/blog/yazi',
      image: 'file',
    });
    expect(metadata.openGraph).not.toHaveProperty('images');
    expect(metadata.twitter).not.toHaveProperty('images');
  });

  it('kapağı olmayan sayfaya varsayılan görsel ve kendi adresini verir', () => {
    const metadata = buildBlogMetadata(chrome, {
      title: 'Arşiv',
      description: 'Özet',
      canonical: pagedPath('/blog/arsiv', 2),
    });
    expect(metadata.alternates?.canonical).toBe('/blog/arsiv?sayfa=2');
    expect(metadata.openGraph).toMatchObject({
      url: '/blog/arsiv?sayfa=2',
      images: [{ url: '/og.png' }],
    });
    expect(pagedPath('/blog/arsiv', 1)).toBe('/blog/arsiv');
  });

  it('dizin dışı sayfada bağlantıları izlenebilir bırakır', () => {
    expect(blogRobots(chrome, false)).toMatchObject({
      index: false,
      follow: true,
    });
    expect(blogRobots({ indexable: false })).toMatchObject({
      index: false,
      follow: false,
    });
  });

  it('yazısı olmayan konuyu dizine açmaz ve boş liste yayınlamaz', () => {
    expect(hasIndexablePosts(undefined)).toBe(false);
    expect(hasIndexablePosts({ postCount: 0 })).toBe(false);
    expect(hasIndexablePosts({ postCount: 1 })).toBe(true);
    const [page] = itemListJsonLd(settings, {
      name: 'Boş',
      description: '',
      path: '/blog/etiket/bos',
      items: [],
    })['@graph'];
    expect(page).toHaveProperty('mainEntity', undefined);
  });
});

describe('blog yazı gövdesi', () => {
  it('formülü sunucuda MathML ile çizer', () => {
    const stored =
      '<p>Sonuç <span data-type="inline-math" data-latex="a &lt; b"></span></p>';
    const html = renderBlogMath(renderBlogContentHtml(stored, 'Sonuç'));
    expect(html).toContain('<math');
    expect(html).toContain('data-latex="a &lt; b"');
    expect(html).not.toContain('katex-error');
  });

  it('formül içinden bağlantı veya betik üretmez', () => {
    const html = renderBlogMath(
      '<span data-type="inline-math" data-latex="\\href{javascript:alert(1)}{x}&lt;script&gt;"></span>',
    );
    expect(html).not.toMatch(/<a\b|<script|href="javascript/i);
  });

  it('blokları birleştirmeden ve kaçışları çözerek düz metin çıkarır', () => {
    const { text, tableOfContents } = prepareBlogDocument(
      '<h2>Ar-Ge &amp; Üretim</h2><p>İlk cümle.</p><p>İkinci cümle.</p>',
    );
    expect(text).toBe('Ar-Ge & Üretim İlk cümle. İkinci cümle.');
    expect(tableOfContents[0].text).toBe('Ar-Ge & Üretim');
  });
});

describe('yayınlama kuralları', () => {
  const now = new Date('2026-12-27T12:00:00Z');

  it('yayın tarihini duruma göre belirler', () => {
    const later = '2027-01-10T09:00:00Z';
    const earlier = '2026-10-01T09:00:00Z';
    const resolve = (
      status: 'draft' | 'scheduled' | 'published',
      publishedAt = '',
      scheduledFor = '',
    ) => resolvePublishedAt({ status, publishedAt, scheduledFor }, now);
    expect(resolve('scheduled', earlier, later)).toBe(later);
    expect(resolve('published', later)).toBe(now.toISOString());
    expect(resolve('published', earlier)).toBe(earlier);
    expect(resolve('draft', later)).toBe('');
  });

  const input = {
    slug: 'ornek',
    title: 'Örnek',
    excerpt: 'Özet',
    contentJson: {},
    contentHtml: '<p>Gövde</p>',
    status: 'published',
    authorName: 'Muhammed Akan',
  };
  const accepts = (patch: Partial<typeof input>) =>
    blogPostInputSchema.safeParse({ ...input, ...patch }).success;

  it('sabit blog sayfalarının adını yazıya vermez', () => {
    expect(accepts({})).toBe(true);
    expect(accepts({ slug: 'arsiv' })).toBe(false);
    expect(accepts({ slug: 'seriler' })).toBe(false);
  });

  it('gövdesiz veya açıklamasız yazıyı yayınlamaz, taslağa izin verir', () => {
    expect(accepts({ contentHtml: '<p>&nbsp;</p>' })).toBe(false);
    expect(accepts({ excerpt: '' })).toBe(false);
    expect(accepts({ status: 'draft', contentHtml: '', excerpt: '' })).toBe(
      true,
    );
  });
});
