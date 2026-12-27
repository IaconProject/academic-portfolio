import { Literata, Source_Sans_3 } from 'next/font/google';

// `subsets` yalnız ön yüklenecek dosyaları seçer: Türkçe metnin çoğu temel
// `latin` dosyasından, ğ/ş/ı/İ ise `latin-ext` dosyasından gelir.
const blogSans = Source_Sans_3({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  variable: '--font-blog-sans',
});

const blogSerif = Literata({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  variable: '--font-blog-serif',
});

// Eğik harf yalnız yazı içindeki vurgularda geçer; ön yüklemeye değmez.
const blogSerifItalic = Literata({
  subsets: ['latin', 'latin-ext'],
  style: 'italic',
  display: 'swap',
  preload: false,
  variable: '--font-blog-serif-italic',
});

export const blogFontVariables = `${blogSans.variable} ${blogSerif.variable} ${blogSerifItalic.variable}`;
