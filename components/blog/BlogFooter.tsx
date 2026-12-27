import Link from 'next/link';
import type { BlogNavigationItem, BlogSettings } from '@/lib/blog/types';
import { safeHttpUrl } from '@/lib/url-security';

const LINK_CLASS =
  'blog-focus-ring inline-flex min-h-11 items-center rounded font-semibold hover:underline hover:underline-offset-4';

export function BlogFooter({
  settings,
  navigation,
}: {
  settings: BlogSettings;
  navigation: BlogNavigationItem[];
}) {
  const sorted = navigation
    .filter((item) => !item.parentId)
    .sort((left, right) => left.sortOrder - right.sortOrder);
  const items = [
    ...sorted.filter(
      (item) => item.location === 'header' && item.href.startsWith('/blog/'),
    ),
    ...sorted.filter((item) => item.location !== 'header'),
  ];
  const socialLinks = settings.socialLinks
    .map((item) => ({ ...item, url: safeHttpUrl(item.url) }))
    .filter((item): item is { label: string; url: string } => Boolean(item.url));

  return (
    <footer className="blog-footer text-base text-blog-on-sage">
      <div className="blog-container flex flex-wrap items-center justify-between gap-x-8 gap-y-1 pb-2 pt-3">
        <p className="font-semibold">
          © {new Date().getUTCFullYear()} {settings.authorName}
        </p>
        <nav aria-label="Alt menü">
          <ul className="flex flex-wrap gap-x-6">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  href={item.href}
                  target={item.openInNewTab ? '_blank' : undefined}
                  rel={item.openInNewTab ? 'noopener noreferrer' : undefined}
                  className={LINK_CLASS}
                >
                  {item.label}
                </Link>
              </li>
            ))}
            {socialLinks.map((item) => (
              <li key={`${item.label}-${item.url}`}>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={LINK_CLASS}
                >
                  {item.label}
                </a>
              </li>
            ))}
            <li>
              <Link href="/" className={LINK_CLASS}>
                Yazar hakkında
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
