import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, Clock3, ShieldAlert } from 'lucide-react';
import { BlogNotice } from '@/components/blog/BlogNotice';

export const metadata: Metadata = {
  title: 'Bülten doğrulaması',
  robots: { index: false, follow: false, noarchive: true },
};

export default async function NewsletterConfirmedPage({
  searchParams,
}: {
  searchParams: Promise<{ durum?: string }>;
}) {
  const { durum } = await searchParams;
  const success = durum === 'basarili' || durum === 'zaten-onayli';
  const expired = durum === 'suresi-doldu';
  const Icon = success ? CheckCircle2 : expired ? Clock3 : ShieldAlert;
  const title = success
    ? durum === 'zaten-onayli'
      ? 'Aboneliğiniz zaten onaylı'
      : 'Aboneliğiniz onaylandı'
    : expired
      ? 'Doğrulama bağlantısının süresi doldu'
      : 'Bağlantı doğrulanamadı';
  const description = success
    ? 'Yeni incelemeler yayımlandığında e-posta ile bilgilendirileceksiniz.'
    : 'Blog ana sayfasındaki formdan yeniden kayıt isteği oluşturabilirsiniz.';

  return (
    <BlogNotice icon={Icon} title={title} description={description}>
      <Link
        href="/blog"
        className="blog-focus-ring blog-button blog-button--primary mt-6"
      >
        Blog ana sayfasına dön
      </Link>
    </BlogNotice>
  );
}
