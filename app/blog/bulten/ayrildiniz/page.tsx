import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { BlogNotice } from '@/components/blog/BlogNotice';

export const metadata: Metadata = {
  title: 'Bülten aboneliği',
  robots: { index: false, follow: false, noarchive: true },
};

export default async function NewsletterUnsubscribedPage({
  searchParams,
}: {
  searchParams: Promise<{ durum?: string }>;
}) {
  const { durum } = await searchParams;
  const success = durum === 'basarili';
  const Icon = success ? CheckCircle2 : ShieldAlert;
  const title = success
    ? 'Bülten aboneliğiniz sonlandırıldı'
    : 'Abonelik bağlantısı doğrulanamadı';
  const description = success
    ? 'Bu adrese yeni bülten gönderilmeyecek. Fikrinizi değiştirirseniz yeniden katılabilirsiniz.'
    : 'İşlem tamamlanmadı. Sorun devam ederse site iletişim kanalını kullanabilirsiniz.';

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
