import type { Metadata } from 'next';
import Link from 'next/link';
import { MailX, ShieldAlert } from 'lucide-react';
import { BlogNotice } from '@/components/blog/BlogNotice';

export const metadata: Metadata = {
  title: 'Bülten aboneliğinden ayrıl',
  robots: { index: false, follow: false, noarchive: true },
};

export default async function NewsletterUnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token = '' } = await searchParams;
  const validToken = /^[A-Za-z0-9_-]{40,100}$/.test(token);

  return (
    <BlogNotice
      icon={validToken ? MailX : ShieldAlert}
      title={
        validToken ? 'Bülten aboneliğinden ayrılın' : 'Bağlantı geçerli değil'
      }
      description={
        validToken
          ? 'Onayladığınızda bu adrese yeni bülten gönderilmeyecek. Daha sonra aynı formdan yeniden katılabilirsiniz.'
          : 'E-postadaki abonelikten ayrılma bağlantısını eksiksiz açtığınızdan emin olun.'
      }
    >
      {validToken ? (
        <form
          method="post"
          action="/api/blog/newsletter/unsubscribe"
          className="mt-6"
        >
          <input type="hidden" name="token" value={token} />
          <button
            type="submit"
            className="blog-focus-ring blog-button blog-button--primary"
          >
            Aboneliğimi sonlandır
          </button>
        </form>
      ) : null}
      <Link
        href="/blog"
        className="blog-focus-ring blog-link mt-4 inline-flex min-h-11 items-center rounded font-bold"
      >
        Bloga dön
      </Link>
    </BlogNotice>
  );
}
