import type { BlogPostSummary } from './types';

const BASE = '/media/blog';

/** Her çizimin üç zemin rengi vardır (`ad-1.svg` … `ad-3.svg`). */
export const ILLUSTRATION_VARIANTS = 3;

/**
 * Kapak görseli yüklenmemiş yazılarda gösterilen çizimler. Yazıya göre
 * otomatik seçildikleri için yalnız konunun geneline uyan sahneler bulunur;
 * "arz", "light" veya "sozlesme" gibi belirli bir konuyu anlatan çizimler
 * ilgisiz bir yazıda yanıltıcı olur.
 */
export const TOPIC_ILLUSTRATIONS: Record<string, readonly string[]> = {
  'blok-zinciri': ['merkle', 'zincir', 'bloklar', 'defter'],
  bitcoin: ['bitcoin', 'maden', 'bakiye', 'zincir'],
  'kripto-paralar': ['kripto', 'cuzdan', 'paralar', 'terazi'],
  'yapay-zeka': ['dil', 'sohbet', 'ekran', 'cip'],
  altyapi: ['sunucu', 'ag', 'imza', 'cip'],
};

export const GENERAL_ILLUSTRATIONS = [
  'kitaplik',
  'defter',
  'ekran',
  'bekle',
] as const;

export const HOME_ILLUSTRATION = `${BASE}/hero.svg`;
export const SERIES_ILLUSTRATION = `${BASE}/seri.svg`;

function hash(value: string): number {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  // Son bitleri karıştırmadan mod almak benzer adresleri aynı çizime düşürür.
  result ^= result >>> 15;
  result = Math.imul(result, 2246822507);
  return (result ^ (result >>> 13)) >>> 0;
}

function choose(names: readonly string[], seed: string) {
  const value = hash(seed);
  return {
    name: names[value % names.length],
    variant: (Math.floor(value / names.length) % ILLUSTRATION_VARIANTS) + 1,
  };
}

function pick(names: readonly string[], seed: string): string {
  const { name, variant } = choose(names, seed);
  return `${BASE}/${name}-${variant}.svg`;
}

type IllustratedPost = Pick<BlogPostSummary, 'slug'> &
  Partial<Pick<BlogPostSummary, 'category'>>;

function postScenes(post: IllustratedPost) {
  return (
    TOPIC_ILLUSTRATIONS[post.category?.slug || ''] || GENERAL_ILLUSTRATIONS
  );
}

export function postIllustration(post: IllustratedPost): string {
  return pick(postScenes(post), post.slug);
}

/**
 * Bir listedeki çizimler. Yazı kendi çizimini korur; aynı sahne listede daha
 * önce geçtiyse konunun en az kullanılan sahnesine geçilir.
 */
export function listIllustrations(posts: IllustratedPost[]): string[] {
  const used = new Map<string, number>();
  return posts.map((post) => {
    const names = postScenes(post);
    const own = choose(names, post.slug);
    const start = names.indexOf(own.name);
    let name = own.name;
    for (let step = 1; step < names.length; step += 1) {
      const candidate = names[(start + step) % names.length];
      if ((used.get(candidate) || 0) < (used.get(name) || 0)) name = candidate;
    }
    used.set(name, (used.get(name) || 0) + 1);
    return `${BASE}/${name}-${own.variant}.svg`;
  });
}

export function categoryIllustration(slug: string): string {
  const names = TOPIC_ILLUSTRATIONS[slug];
  return names ? `${BASE}/${names[0]}-1.svg` : pick(GENERAL_ILLUSTRATIONS, slug);
}
