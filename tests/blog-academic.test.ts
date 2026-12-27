import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildCitation,
  checkCitations,
  citationAuthor,
  renderAcademicHtml,
  shouldNumberSections,
} from '../lib/blog/academic';
import { renderBlogContentHtml } from '../lib/blog/content';
import {
  categoryIllustration,
  GENERAL_ILLUSTRATIONS,
  HOME_ILLUSTRATION,
  listIllustrations,
  ILLUSTRATION_VARIANTS,
  postIllustration,
  SERIES_ILLUSTRATION,
  TOPIC_ILLUSTRATIONS,
} from '../lib/blog/illustrations';
import type { BlogSource } from '../lib/blog/types';

const source = (title: string): BlogSource => ({
  id: title,
  citationKey: title,
  title,
  authors: ['A. <Yazar>'],
  publisher: 'Yayın',
  publicationYear: 2008,
  sortOrder: 0,
});
const sources = [source('Birinci'), source('İkinci')];
const count = (html: string, needle: string) => html.split(needle).length - 1;

describe('akademik yazı düzeni', () => {
  it('köşeli atıfları kaynakçaya bağlar ve notu bir kez ekler', () => {
    const html = renderAcademicHtml(
      '<p>Önce [1], sonra [1, 2].</p><p>Yine [2].</p>',
      sources,
    );
    expect(count(html, 'href="#atif-kaynak-1"')).toBe(2);
    expect(count(html, 'href="#atif-kaynak-2"')).toBe(2);
    expect(count(html, 'class="blog-sidenote"')).toBe(2);
    expect(html).toContain('A. &lt;Yazar&gt;');
    expect(html).toContain('[<a');
  });

  it('kodu, bağlantıyı ve kaynakçada olmayan sayıyı atıf saymaz', () => {
    const html =
      '<pre><code>dizi[1]</code></pre><p><code>x[1]</code> <a href="/a">[1]</a> [9] [0]</p>';
    expect(renderAcademicHtml(html, sources)).toBe(html);
    expect(renderAcademicHtml('<p>[1]</p>', [])).toBe('<p>[1]</p>');
  });

  it('atıf eklerken metni ve iç içe etiketleri bozmaz', () => {
    const html =
      '<ul><li><p>a < b [1]</p><img src="/x.png" alt="[1]"><br>son</li></ul><p>x</p>';
    const plain = renderAcademicHtml(html, sources)
      .replace(/<div class="blog-sidenotes"[\s\S]*?<\/div>/g, '')
      .replace(/<a class="blog-citation"[^>]*>(\d+)<\/a>/g, '$1');
    expect(plain).toBe(html);
  });

  it('şekil, tablo ve eşitlikleri numaralar', () => {
    const html = renderAcademicHtml(
      renderBlogContentHtml(
        '<figure><img src="/a.png" alt="a"><figcaption>Ağaç</figcaption></figure>' +
          '<figure><img src="/b.png" alt="b"><figcaption>Şekil 7. Kök</figcaption></figure>' +
          '<p>Tablo 1. Boyut</p><table><tbody><tr><td>1</td></tr></tbody></table>' +
          '<div data-type="block-math" data-latex="a=b"></div>' +
          '<div data-type="block-math" data-latex="c=d \\tag{9}"></div>',
        '',
      ),
      [],
    );
    expect(html).toContain('<strong>Şekil 1.</strong> Ağaç');
    expect(html).toContain('<figcaption><strong>Şekil 7.</strong> Kök');
    expect(html).toContain('blog-caption--table"><strong>Tablo 1.</strong> Boyut');
    expect(html).toContain('<div class="blog-table"');
    expect(count(html, 'data-equation=')).toBe(1);
    expect(html).toContain('data-equation="(1)"');
  });

  it('yazarın numaraladığı başlıklara ikinci numara eklemez', () => {
    const toc = (...texts: string[]) =>
      texts.map((text) => ({ text, level: 2 }));
    expect(shouldNumberSections(toc('Giriş', 'Yöntem'))).toBe(true);
    expect(shouldNumberSections(toc('1. Giriş', '2. Yöntem'))).toBe(false);
    expect(shouldNumberSections(toc('Giriş'))).toBe(false);
    expect(shouldNumberSections(toc('Giriş', '2.0 sürümü', 'Sonuç'))).toBe(true);
  });

  it('aralık ve sayfa numaralı atıfları bağlar', () => {
    const range = renderAcademicHtml('<p>[1–2] ve [2, s. 5]</p>', sources);
    expect(count(range, 'href="#atif-kaynak-1"')).toBe(1);
    expect(count(range, 'href="#atif-kaynak-2"')).toBe(2);
    expect(range).toContain('</a>, s. 5]');
    expect(count(range, 'class="blog-sidenote"')).toBe(2);
    expect(renderAcademicHtml('<p>[2-1] [1-9]</p>', sources)).toBe(
      '<p>[2-1] [1-9]</p>',
    );
  });

  it('kaynağı olmayan atfı ve atıfsız kaynağı bildirir', () => {
    expect(checkCitations('Önce [1-2], sonra [5].', 3)).toEqual({
      cited: [1, 2, 5],
      missing: [5],
      unused: [3],
    });
  });

  it('atıflı tablonun başlığını tanır, iç içe tabloyu bir kez sarar', () => {
    const html = renderAcademicHtml(
      '<p>Tablo 1. Boyut</p><table><tbody><tr><td>[1]<table><tbody><tr><td>iç</td></tr></tbody></table></td></tr></tbody></table><p>son</p>',
      sources,
    );
    expect(html).toContain('blog-caption--table"><strong>Tablo 1.</strong>');
    expect(count(html, 'class="blog-table"')).toBe(1);
    expect(html.endsWith('</table></div><p>son</p>')).toBe(true);
  });

  it('atfı APA biçiminde kurar', () => {
    expect(citationAuthor('Muhammed Akan')).toBe('Akan, M.');
    const { before, title, after } = buildCitation({
      authorName: 'Muhammed Akan',
      title: 'Merkle ağacı nasıl özetler?',
      siteName: 'Örnek Blog',
      url: 'https://ornek.com/blog/merkle',
      // İstanbul'da ertesi gündür.
      publishedAt: '2026-12-17T22:30:00Z',
    });
    expect(before + title + after).toBe(
      'Akan, M. (2026, 18 Aralık). Merkle ağacı nasıl özetler? Örnek Blog. https://ornek.com/blog/merkle',
    );
  });
});

describe('blog çizimleri', () => {
  const file = (url: string) => path.join(process.cwd(), 'public', url);

  it('seçilebilecek her çizimin dosyası vardır', () => {
    const names = new Set([
      ...Object.values(TOPIC_ILLUSTRATIONS).flat(),
      ...GENERAL_ILLUSTRATIONS,
    ]);
    for (const name of Array.from(names)) {
      for (let variant = 1; variant <= ILLUSTRATION_VARIANTS; variant += 1) {
        expect(existsSync(file(`/media/blog/${name}-${variant}.svg`))).toBe(true);
      }
    }
    expect(existsSync(file(HOME_ILLUSTRATION))).toBe(true);
    expect(existsSync(file(SERIES_ILLUSTRATION))).toBe(true);
    expect(existsSync(file(categoryIllustration('yeni-konu')))).toBe(true);
  });

  it('bir listede konunun sahnelerini tekrarlamadan önce hepsini kullanır', () => {
    const list = listIllustrations(
      ['a', 'b', 'c', 'd'].map((slug) => ({ slug, category: undefined })),
    ).map((url) => url.replace(/-\d\.svg$/, ''));
    expect(new Set(list).size).toBe(4);
  });

  it('aynı yazıya hep aynı çizimi, kategorisiz yazıya genel çizimi verir', () => {
    const post = { slug: 'merkle-agaci', category: undefined };
    expect(postIllustration(post)).toBe(postIllustration({ ...post }));
    expect(
      GENERAL_ILLUSTRATIONS.some((name) =>
        postIllustration(post).startsWith(`/media/blog/${name}-`),
      ),
    ).toBe(true);
  });
});
