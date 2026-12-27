import type { Metadata } from 'next';
import { IBM_Plex_Sans, Source_Serif_4 } from 'next/font/google';
import { BlogFooter } from '@/components/blog/BlogFooter';
import { BlogHeader } from '@/components/blog/BlogHeader';
import { getBlogChrome } from '@/lib/blog/repository';

export const revalidate = 300;

// `subsets` yalnız ön yüklenecek dosyaları seçer: Türkçe metnin çoğu temel
// `latin` dosyasından, ğ/ş/ı/İ ise `latin-ext` dosyasından gelir.
const blogSans = IBM_Plex_Sans({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  variable: '--font-blog-sans',
});

const blogSerif = Source_Serif_4({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  variable: '--font-blog-serif',
});

// Canonical, robots ve sosyal kart alanları burada verilmez: alt sayfalar ve
// 404 yanıtları /blog'un adresini miras alırdı. Bkz. `buildBlogMetadata`.
export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getBlogChrome();
  return {
    title: {
      default: settings.siteName,
      template: `%s | ${settings.siteName}`,
    },
  };
}

export default async function BlogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { settings, navigation } = await getBlogChrome();

  return (
    <div
      className={`${blogSans.variable} ${blogSerif.variable} blog-shell flex min-h-screen flex-col bg-[#f6f2e9] text-stone-900 selection:bg-amber-300 selection:text-stone-950 dark:bg-[#121110] dark:text-stone-100`}
    >
      <BlogHeader settings={settings} navigation={navigation} />
      {children}
      <BlogFooter settings={settings} navigation={navigation} />
    </div>
  );
}
