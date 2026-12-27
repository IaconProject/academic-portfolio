import type { Metadata } from 'next';
import Link from 'next/link';

// `robots`, `canonical` ve sosyal kart alanları üst düzenlerden miras kalmasın;
// 404 yanıtına `noindex` etiketini Next kendisi ekler.
export const metadata: Metadata = {
  title: { absolute: 'Sayfa bulunamadı' },
  description: null,
  keywords: null,
  robots: null,
  alternates: null,
  openGraph: null,
  twitter: null,
};

const links = [
  { href: '/', label: 'Ana sayfa' },
  { href: '/yayinlar', label: 'Akademik yayınlar' },
  { href: '/projeler', label: 'Araştırma projeleri' },
  { href: '/blog', label: 'Blog' },
];

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-6 py-24 text-center text-academic-ink">
      <p className="text-sm font-semibold text-academic-slate">404</p>
      <h1 className="mt-3 text-balance text-academic-ink font-serif text-3xl font-bold tracking-tight">
        Sayfa bulunamadı
      </h1>
      <p className="mt-4 leading-7 text-academic-slate">
        Bu adres taşınmış, silinmiş veya yanlış yazılmış olabilir.
      </p>
      <nav aria-label="Önerilen sayfalar" className="mt-8">
        <ul className="flex flex-wrap justify-center gap-x-6 gap-y-3">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="font-semibold text-academic-ink underline underline-offset-4"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  );
}
