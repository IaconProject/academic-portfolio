import type { BlogSource } from './types';

const VOID_TAGS = new Set(['br', 'hr', 'img', 'input']);
/** İçindeki "[1]" bir dizi erişimi ya da formül olabilir, atıf sayılmaz. */
const LITERAL_TAGS = new Set(['pre', 'code', 'a', 'h2', 'h3', 'h4', 'h5']);
/** "[1]", "[1, 3]", "[1-3]" ve sayfa numaralı "[1, s. 5]". */
const CITATION =
  /\[(\d{1,3}(?:\s*[,–-]\s*\d{1,3})*)(,\s*s\.\s*\d+(?:\s*[–-]\s*\d+)?)?\]/g;
const TOKEN = /<(\/?)([a-z][a-z0-9]*)\b([^>]*)>|([^<]+)|</gi;

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Atıftaki sayılar; "1-3" aralığı açılır. Ters aralık atıf değildir. */
function citedNumbers(list: string): number[] {
  const numbers: number[] = [];
  for (const part of list.split(',')) {
    const [from, to = from, ...rest] = part.split(/[–-]/).map(Number);
    if (rest.length || to < from) return [];
    for (let number = from; number <= to; number += 1) numbers.push(number);
  }
  return numbers;
}

/** Panelde gösterilir: kaynağı olmayan atıflar ve metinde geçmeyen kaynaklar. */
export function checkCitations(text: string, sourceCount: number) {
  const cited = new Set<number>();
  for (const match of Array.from(text.matchAll(CITATION))) {
    citedNumbers(match[1]).forEach((number) => cited.add(number));
  }
  const numbers = Array.from(cited).sort((a, b) => a - b);
  return {
    cited: numbers,
    missing: numbers.filter((number) => number > sourceCount),
    unused: Array.from({ length: sourceCount }, (_, index) => index + 1).filter(
      (number) => !cited.has(number),
    ),
  };
}

export function sourceAnchor(number: number) {
  return `atif-kaynak-${number}`;
}

export function sourceSummary(
  source: Pick<BlogSource, 'title' | 'authors' | 'publisher' | 'publicationYear'>,
) {
  return [
    source.authors.join(', '),
    source.title,
    [source.publisher, source.publicationYear].filter(Boolean).join(', '),
  ]
    .filter(Boolean)
    .map((part) => (/[.?!…]$/.test(part) ? part : `${part}.`))
    .join(' ');
}

/**
 * Metindeki "[1]" atıflarını kaynakçaya bağlar ve atfın geçtiği bloktan önce
 * geniş ekranda kenarda duran bir kaynak notu ekler.
 */
function linkCitations(html: string, sources: BlogSource[]) {
  if (!sources.length) return html;

  const blocks: string[] = [];
  const noted = new Set<number>();
  let open: string[] = [];
  let block = '';
  let cited: number[] = [];

  const flush = () => {
    const notes = Array.from(new Set(cited))
      .filter((number) => !noted.has(number))
      .map((number) => {
        noted.add(number);
        return `<small class="blog-sidenote"><b>[${number}]</b> ${escapeHtml(
          sourceSummary(sources[number - 1]),
        )}</small>`;
      })
      .join('');
    // Not, kaynakçanın kopyasıdır; ekran okuyucuda ikinci kez okunmaz.
    blocks.push(
      notes ? `<div class="blog-sidenotes" aria-hidden="true">${notes}</div>` : '',
      block,
    );
    block = '';
    cited = [];
  };

  for (const match of Array.from(html.matchAll(TOKEN))) {
    const [token, closing, rawName, , text] = match;
    if (text !== undefined) {
      block += open.some((name) => LITERAL_TAGS.has(name))
        ? text
        : text.replace(CITATION, (raw: string, list: string, page = '') => {
            const numbers = citedNumbers(list);
            if (
              !numbers.length ||
              numbers.some((number) => number < 1 || number > sources.length)
            ) {
              return raw;
            }
            cited.push(...numbers);
            const links = list.replace(
              /\d+/g,
              (number) =>
                `<a class="blog-citation" href="#${sourceAnchor(
                  Number(number),
                )}" aria-label="Kaynak ${Number(number)}">${number}</a>`,
            );
            return `[${links}${page}]`;
          });
      continue;
    }
    block += token;
    const name = (rawName || '').toLowerCase();
    if (!name || VOID_TAGS.has(name)) continue;
    if (closing) {
      const index = open.lastIndexOf(name);
      if (index >= 0) open = open.slice(0, index);
      if (!open.length) flush();
    } else {
      open.push(name);
    }
  }
  flush();
  return blocks.join('');
}

/** Yazarın kendi yazdığı "Tablo 1." etiketi de otomatik olan gibi kalın durur. */
function boldLabel(caption: string) {
  return caption.replace(
    /^(\s*)((?:Tablo|Şekil)\s*\d*\s*[.:])/i,
    '$1<strong>$2</strong>',
  );
}

function numberFigures(html: string) {
  let figure = 0;
  return html.replace(
    /<figcaption([^>]*)>([\s\S]*?)<\/figcaption>/gi,
    (_full, attributes: string, content: string) => {
      figure += 1;
      const caption = /^\s*(?:<[^>]+>\s*)*Şekil\s*\d/i.test(content)
        ? boldLabel(content)
        : `<strong>Şekil ${figure}.</strong> ${content}`;
      return `<figcaption${attributes}>${caption}</figcaption>`;
    },
  );
}

/** "Tablo 1. …" satırı tablonun, "Şekil 1. …" satırı görselin yazısıdır. */
function styleCaptions(html: string) {
  return html
    .replace(
      /<p(?:\s[^>]*)?>((?:<[^>]+>)*Tablo\s*\d*\s*[.:](?:(?!<\/p>)[\s\S])*)<\/p>(?=\s*<table\b)/gi,
      (_full, caption: string) =>
        `<p class="blog-caption blog-caption--table">${boldLabel(caption)}</p>`,
    )
    .replace(
      /(<img\b[^>]*>(?:\s*<\/(?:p|figure)>)?\s*)<p(?:\s[^>]*)?>((?:<[^>]+>)*Şekil\s*\d*\s*[.:](?:(?!<\/p>)[\s\S])*)<\/p>/gi,
      (_full, image: string, caption: string) =>
        `${image}<p class="blog-caption">${boldLabel(caption)}</p>`,
    );
}

/** Geniş tablo sayfayı değil kendi kutusunu kaydırır ve klavyeyle gezilir. */
function wrapTables(html: string) {
  let table = 0;
  let depth = 0;
  // Hücre içindeki tablo ayrıca sarılmaz.
  return html.replace(/<(\/?)table\b[^>]*>/gi, (tag, closing: string) => {
    if (closing) {
      depth -= 1;
      return depth === 0 ? `${tag}</div>` : tag;
    }
    depth += 1;
    if (depth > 1) return tag;
    table += 1;
    return `<div class="blog-table" role="region" aria-label="Tablo ${table}" tabindex="0">${tag}`;
  });
}

function numberEquations(html: string) {
  let equation = 0;
  return html.replace(
    /<div\b(?=[^>]*\sdata-type="block-math")(?=[^>]*\sdata-latex="([^"]*)")/gi,
    (tag, latex: string) => {
      if (!latex.trim() || /\\(?:no)?tag\b/.test(latex)) return tag;
      equation += 1;
      return `${tag} data-equation="(${equation})"`;
    },
  );
}

/**
 * Yazıyı makale düzenine getirir. Yalnız `renderBlogContentHtml` çıktısına ve
 * `renderBlogMath` çağrısından önce uygulanmalıdır: öznitelikler kaçışlıdır ve
 * formüllerin çizilmiş hâli metin olarak taranmaz.
 */
export function renderAcademicHtml(html: string, sources: BlogSource[]) {
  // Kaynak notu tablo ile başlığının arasına girebilir; önce başlık tanınır.
  return numberEquations(
    wrapTables(linkCitations(styleCaptions(numberFigures(html)), sources)),
  );
}

/** Yazar başlıkları kendisi numaraladıysa ikinci bir numara eklenmez. */
export function shouldNumberSections(
  toc: Array<{ text: string; level: number }>,
) {
  const sections = toc.filter((item) => item.level === 2);
  // "2.0 sürümü" numaralı başlık değildir; tek bir "1. nesil" de yetmez.
  const numbered = sections.filter((item) =>
    /^\s*(?:\d+|[IVX]+)\s*[.)]\s/.test(item.text),
  );
  return sections.length > 1 && numbered.length * 2 <= sections.length;
}

/** "Muhammed Akan" → "Akan, M." */
export function citationAuthor(name: string) {
  const parts = name.trim().split(/\s+/);
  const surname = parts.pop() || '';
  const initials = parts.map(
    (part) => `${part.charAt(0).toLocaleUpperCase('tr')}.`,
  );
  return initials.length ? `${surname}, ${initials.join(' ')}` : surname;
}

const citationDate = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  timeZone: 'Europe/Istanbul',
});
const citationYear = new Intl.DateTimeFormat('tr-TR', {
  year: 'numeric',
  timeZone: 'Europe/Istanbul',
});

export interface BlogCitation {
  before: string;
  title: string;
  after: string;
}

/** APA biçiminde atıf; başlık eğik yazılabilsin diye üç parça döner. */
export function buildCitation({
  authorName,
  title,
  siteName,
  url,
  publishedAt,
}: {
  authorName: string;
  title: string;
  siteName: string;
  url: string;
  publishedAt?: string;
}): BlogCitation {
  const published = publishedAt ? new Date(publishedAt) : undefined;
  const date = published
    ? `${citationYear.format(published)}, ${citationDate.format(published)}`
    : 't.y.';
  const heading = title.trim();
  return {
    before: `${citationAuthor(authorName)} (${date}). `,
    title: /[.?!…]$/.test(heading) ? heading : `${heading}.`,
    after: ` ${siteName}. ${url}`,
  };
}
