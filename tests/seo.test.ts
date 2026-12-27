import { beforeEach, describe, expect, it } from 'vitest';
import { initialPortfolioData } from '../lib/initial-data';
import { buildSeoMetadata } from '../lib/seo-metadata';
import {
  absoluteUrl,
  authorNode,
  buildCollectionJsonLd,
  buildHomeJsonLd,
  buildPublicationJsonLd,
  buildRobotsTxt,
  createsRedirectLoop,
  findSeoPage,
  getSiteUrl,
  indexableImageUrl,
  isContentPublished,
  normalizePath,
  normalizeRobotsRules,
  normalizeSitemapConfig,
  normalizeSiteUrl,
  plainText,
  publicationListNode,
  runDataSeoAudit,
  slugifyTurkish,
  validSameAs,
} from '../lib/seo';

beforeEach(() => {
  process.env.SITE_URL = 'https://www.muhammedakan.com';
  delete process.env.VERCEL_ENV;
});

describe('canonical URL sözleşmesi', () => {
  it('origin ve yolları normalize eder', () => {
    expect(normalizeSiteUrl('http://www.muhammedakan.com///')).toBe(
      'https://www.muhammedakan.com'
    );
    expect(getSiteUrl()).toBe('https://www.muhammedakan.com');
    expect(absoluteUrl('/yayinlar')).toBe(
      'https://www.muhammedakan.com/yayinlar'
    );
    expect(normalizePath('https://example.com/eski//yol/')).toBe('/eski/yol');
  });
});

describe('Türkçe slug', () => {
  it('Türkçe karakterleri kararlı ve URL güvenli biçime çevirir', () => {
    expect(slugifyTurkish('İslâm Hukuku, Yapay Zekâ ve Fıkıh')).toBe(
      'islam-hukuku-yapay-zeka-ve-fikih'
    );
  });

  it('aynı başlığın aynı slugı üretmesini garanti eder', () => {
    const title = 'Akıllı Sözleşmeler ve Fıkıh';
    expect(slugifyTurkish(title)).toBe(slugifyTurkish(title));
  });
});

describe('metadata önceliği ve indeksleme', () => {
  it('sayfa overrideını içerik ve site varsayılanından önce kullanır', () => {
    const data = {
      ...initialPortfolioData,
      seoPages: [
        {
          routeKey: 'article:test',
          path: '/yazilar/test',
          locale: 'tr' as const,
          title: 'Özel SEO Başlığı',
          description: 'Özel sayfa açıklaması arama sonucu için yeterince açıklayıcıdır.',
          relatedKeywords: [],
          index: true,
          follow: true,
          includeInSitemap: true,
        },
      ],
    };
    const metadata = buildSeoMetadata({
      data,
      routeKey: 'article:test',
      path: '/yazilar/test',
      title: 'İçerik Başlığı',
      description: 'İçerik açıklaması',
      type: 'article',
    });
    expect(metadata.title).toBe('Özel SEO Başlığı');
    expect(metadata.description).toContain('Özel sayfa açıklaması');
    expect(metadata.keywords).toContain('İslam Hukuku');
    expect(metadata.alternates?.canonical).toBe(
      'https://www.muhammedakan.com/yazilar/test'
    );
  });

  it('detay başlığında site başlık şablonunu uygular', () => {
    const metadata = buildSeoMetadata({
      data: initialPortfolioData,
      routeKey: 'article:unknown',
      path: '/yazilar/ornek',
      title: 'Örnek İçerik',
      description: 'Örnek içerik açıklaması.',
      type: 'article',
    });
    expect(metadata.title).toBe('Örnek İçerik | Muhammed Akan');
  });

  it('preview ortamını noindex yapar', () => {
    process.env.VERCEL_ENV = 'preview';
    const metadata = buildSeoMetadata({
      data: initialPortfolioData,
      routeKey: 'home',
      path: '/',
    });
    expect((metadata.robots as Record<string, unknown>).index).toBe(false);
  });
});

describe('yayın durumu, sayfa ve redirect kuralları', () => {
  it('yalnız zamanı gelen scheduled içeriği yayınlanmış kabul eder', () => {
    expect(
      isContentPublished(
        'scheduled',
        new Date(Date.now() - 60_000).toISOString()
      )
    ).toBe(true);
    expect(
      isContentPublished(
        'scheduled',
        new Date(Date.now() + 60_000).toISOString()
      )
    ).toBe(false);
  });

  it('sayfa kaydı fallback değerlerini override eder', () => {
    const page = findSeoPage(
      [
        {
          routeKey: 'publications:index',
          path: '/yayinlar',
          locale: 'tr',
          title: 'CMS Başlığı',
          relatedKeywords: [],
          index: false,
          follow: false,
          includeInSitemap: false,
        },
      ],
      'publications:index'
    );
    expect(page.title).toBe('CMS Başlığı');
    expect(page.index).toBe(false);
  });

  it('doğrudan ve dolaylı redirect döngülerini reddeder', () => {
    expect(
      createsRedirectLoop([], { fromPath: '/a', toPath: '/a' })
    ).toBe(true);
    expect(
      createsRedirectLoop(
        [
          { fromPath: '/a', toPath: '/b' },
          { fromPath: '/b', toPath: '/c' },
        ],
        { fromPath: '/c', toPath: '/a' }
      )
    ).toBe(true);
    expect(
      createsRedirectLoop([{ fromPath: '/a', toPath: '/b' }], {
        fromPath: '/c',
        toPath: '/a',
      })
    ).toBe(false);
  });
});

describe('schema ve entity güvenliği', () => {
  it('legacy canonical değerini değil deployment originini denetler', () => {
    const data = structuredClone(initialPortfolioData);
    data.seoSettings.canonicalUrl = 'https://legacy.example.com';

    expect(
      runDataSeoAudit(data).issues.some(
        (issue) => issue.code === 'canonical-origin'
      )
    ).toBe(false);
  });

  it('ana sayfayı hedef sorgu ve tekil Person kimliğiyle tanımlar', () => {
    const schema = buildHomeJsonLd(initialPortfolioData);
    const graph = schema['@graph'];
    const profile = graph.find((item) => item['@type'] === 'ProfilePage');
    const person = graph.find((item) => item['@type'] === 'Person');

    expect(profile?.name).toContain('Muhammed Akan Kimdir?');
    expect(profile?.mainEntity).toEqual({
      '@id': 'https://www.muhammedakan.com#person',
    });
    expect(person?.name).toBe('Muhammed Akan');
    expect(person?.mainEntityOfPage).toEqual({
      '@id': 'https://www.muhammedakan.com#profile',
    });
  });

  it('yayın türünü bibliyografik kayda göre seçer', () => {
    const chapter = buildPublicationJsonLd(
      {
        id: '1',
        type: 'Kitap Bölümü',
        title: 'Örnek Bölüm',
        year: '2026',
      },
      initialPortfolioData
    );
    expect(chapter['@type']).toBe('Chapter');
  });

  it('sameAs içine platform ana sayfası ve # eklemez', () => {
    const data = {
      ...initialPortfolioData,
      socialLinks: [
        {
          id: '1',
          platform: 'LinkedIn' as const,
          iconName: 'LinkedIn',
          url: 'https://www.linkedin.com/',
        },
        {
          id: '2',
          platform: 'ORCID' as const,
          iconName: 'ORCID',
          url: 'https://orcid.org/0000-0000-0000-0001',
        },
      ],
    };
    expect(validSameAs(data)).toEqual([
      'https://orcid.org/0000-0000-0000-0001',
    ]);
  });

  it('sağlık skorunu 40/20/20/10/10 kategorilerinden üretir', () => {
    const audit = runDataSeoAudit(initialPortfolioData);
    expect(audit.categoryScores).toBeDefined();
    expect(
      Object.values(audit.categoryScores || {}).reduce(
        (sum, value) => sum + value,
        0
      )
    ).toBe(audit.score);
  });
});

describe('açıklama metni', () => {
  it('Markdown işaretlerini siler, metin içi tire ve alt çizgiyi korur', () => {
    expect(
      plainText(
        '## 2016-2020 dönemi\n\n- **e-posta** ve `snake_case`\n- [GPT-4](https://example.com)\n\n---\n> *Not*'
      )
    ).toBe('2016-2020 dönemi e-posta ve snake_case GPT-4 Not');
  });
});

describe('varlık iddialarının doğruluğu', () => {
  const makale = {
    id: 'm1',
    type: 'Akademik Makale',
    title: 'Örnek Makale',
    publisher: 'Örnek Dergi',
    year: '2024',
  };

  it('kaynağı doğrulanamayan makaleyi ScholarlyArticle saymaz', () => {
    expect(publicationListNode(makale)).toMatchObject({
      '@type': 'CreativeWork',
      publisher: { name: 'Örnek Dergi' },
    });
    expect(
      publicationListNode({ ...makale, doi: '10.1000/xyz' })
    ).toMatchObject({
      '@type': 'ScholarlyArticle',
      url: 'https://doi.org/10.1000/xyz',
      isPartOf: { '@type': 'Periodical' },
    });
  });

  it('eserin tarihini detay sayfasının yayın tarihinden ayırır', () => {
    const schema = buildPublicationJsonLd(
      { ...makale, publishedAt: '2026-08-01T00:00:00Z' },
      initialPortfolioData
    );
    expect(schema.datePublished).toBe('2024');
  });

  it('konuk yazarı site sahibinin kimliğiyle birleştirmez', () => {
    expect(authorNode('MUHAMMED AKAN', 'Muhammed Akan')).toHaveProperty(
      '@id',
      'https://www.muhammedakan.com#person'
    );
    expect(authorNode('Konuk Yazar', 'Muhammed Akan')).toEqual({
      '@type': 'Person',
      name: 'Konuk Yazar',
    });
  });

  it('kurum bağını yalnız süren eğitimden kurar', () => {
    const person = (isCurrent: boolean) =>
      buildHomeJsonLd({
        ...initialPortfolioData,
        education: initialPortfolioData.education.map((item) => ({
          ...item,
          isCurrent,
        })),
      })['@graph'].find((item) => item['@type'] === 'Person') as {
        affiliation?: unknown[];
      };
    expect(person(true).affiliation?.length).toBeGreaterThan(0);
    expect(person(false).affiliation?.length || 0).toBe(0);
  });

  it('sameAs içinde depo, arama ve bozuk ORCID adreslerini eler', () => {
    const link = (id: string, url: string) => ({
      id,
      platform: 'GitHub' as const,
      iconName: 'GitHub',
      url,
    });
    const base = {
      ...initialPortfolioData,
      seoSettings: {
        ...initialPortfolioData.seoSettings,
        orcidUrl: '',
        scholarUrl: '',
      },
    };
    expect(
      validSameAs({
        ...base,
        socialLinks: [
          link('1', 'https://github.com/ornek/'),
          link('2', 'https://github.com/ornek'),
          link('3', 'https://github.com/ornek/depo'),
          link('4', 'https://github.com/search'),
          link('5', 'https://orcid.org/profil'),
        ],
      })
    ).toEqual(['https://github.com/ornek']);
  });

  it('dizin sayfası öğelerini ayrıntılı düğüm olarak listeler', () => {
    const schema = buildCollectionJsonLd(
      {
        name: 'Akademik Yayınlar',
        path: '/yayinlar',
        items: [publicationListNode(makale)],
      },
      initialPortfolioData
    );
    expect(schema['@graph'][0]).toMatchObject({
      '@type': 'CollectionPage',
      mainEntity: {
        numberOfItems: 1,
        itemListElement: [{ position: 1, item: { name: 'Örnek Makale' } }],
      },
    });
  });
});

describe('dizine girebilen görsel adresi', () => {
  it('Supabase görselini noindex başlığı taşımayan uç noktadan verir', () => {
    expect(
      indexableImageUrl('https://proje.supabase.co/storage/v1/a b.png')
    ).toBe(
      'https://www.muhammedakan.com/_next/image?url=https%3A%2F%2Fproje.supabase.co%2Fstorage%2Fv1%2Fa%20b.png&w=1200&q=75'
    );
    expect(indexableImageUrl('/og.png')).toBe(
      'https://www.muhammedakan.com/og.png'
    );
    expect(indexableImageUrl('data:image/png;base64,AA')).toBeUndefined();
  });
});

describe('robots ve sitemap CMS kuralları', () => {
  it('arama ve AI botları için açık politikaları robots.txt çıktısına yazar', () => {
    const robots = buildRobotsTxt(initialPortfolioData.seoSettings, {
      siteUrl: 'https://www.muhammedakan.com',
      production: true,
    });
    expect(robots).toContain('User-Agent: OAI-SearchBot');
    expect(robots).toContain('User-Agent: PerplexityBot');
    expect(robots).toContain('Disallow: /api/');
    expect(robots).toContain(
      'Sitemap: https://www.muhammedakan.com/sitemap.xml'
    );
  });

  it('bozuk crawler verisini güvenli varsayılanlara döndürür', () => {
    expect(normalizeRobotsRules([])[0].userAgents).toEqual(['*']);
    expect(
      normalizeSitemapConfig({
        enabled: true,
        includePublications: true,
        includeProjects: true,
        includeArticles: true,
        additionalPaths: ['/ozel/', '/api/gizli', '/admin'],
      }).additionalPaths
    ).toEqual(['/ozel']);
  });

  it('preview ortamında tüm taramayı kapatır', () => {
    expect(
      buildRobotsTxt(initialPortfolioData.seoSettings, {
        production: false,
      })
    ).toBe('User-Agent: *\nDisallow: /');
  });
});
