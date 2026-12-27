import type { Metadata, Viewport } from 'next';
import { BlogFooter } from '@/components/blog/BlogFooter';
import { BlogHeader } from '@/components/blog/BlogHeader';
import { blogFontVariables } from '@/lib/blog/fonts';
import { getBlogChrome, getBlogHomeData } from '@/lib/blog/repository';

export const revalidate = 300;

// `globals.css` içindeki `--blog-frame` ile aynı renkler.
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#8fae95' },
    { media: '(prefers-color-scheme: dark)', color: '#101812' },
  ],
};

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
  const { settings, navigation, sections } = await getBlogHomeData();
  // Düğme ana sayfadaki forma gider; form yayında değilse düğme de olmaz.
  const newsletterOpen =
    settings.newsletter.enabled &&
    sections.some((section) => section.sectionType === 'newsletter');

  return (
    <div
      className={`${blogFontVariables} blog-theme blog-shell flex min-h-screen flex-col p-2 lg:p-4`}
    >
      {/* `clip`, `hidden` gibi kaydırma alanı açmaz: içindekiler yapışık kalır. */}
      <div className="relative isolate flex flex-1 flex-col overflow-clip rounded-2xl bg-blog-bg lg:rounded-[1.125rem]">
        <BlogHeader
          settings={settings}
          navigation={navigation}
          newsletterOpen={newsletterOpen}
        />
        {children}
      </div>
      <BlogFooter settings={settings} navigation={navigation} />
    </div>
  );
}
