import type { Metadata } from 'next';
import Link from 'next/link';
import { SearchX } from 'lucide-react';
import { BlogNotice } from '@/components/blog/BlogNotice';

// Üst düzenlerin arama ve paylaşım alanları miras kalmasın; `noindex`
// etiketini Next kendisi ekler (bkz. `app/not-found.tsx`).
export const metadata: Metadata = {
  title: { absolute: 'Sayfa bulunamadı' },
  description: null,
  keywords: null,
  robots: null,
  alternates: null,
  openGraph: null,
  twitter: null,
};

export default function BlogNotFound() {
  return (
    <BlogNotice
      icon={SearchX}
      title="Sayfa bulunamadı"
      description="Bu adres taşınmış, silinmiş veya yanlış yazılmış olabilir."
    >
      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
        <Link href="/blog/arsiv" className="blog-focus-ring blog-button blog-button--primary">
          Bütün yazılar
        </Link>
        <Link href="/blog/ara" className="blog-focus-ring blog-button blog-button--outline">
          Yazılarda ara
        </Link>
      </div>
    </BlogNotice>
  );
}
