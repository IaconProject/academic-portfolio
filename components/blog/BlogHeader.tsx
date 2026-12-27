'use client';

import { useEffect, useRef, useState, type MouseEvent } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Leaf, Menu, Moon, Search, Sun, X } from 'lucide-react';
import { syncThemeColor } from '@/lib/theme-color';
import type { BlogNavigationItem, BlogSettings } from '@/lib/blog/types';
import { BlogSearchField } from './BlogSearchField';

export function BlogHeader({
  settings,
  navigation,
  newsletterOpen,
}: {
  settings: BlogSettings;
  navigation: BlogNavigationItem[];
  newsletterOpen: boolean;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const headerItems = navigation
    .filter((item) => item.location === 'header' && !item.parentId)
    .sort((left, right) => left.sortOrder - right.sortOrder);

  useEffect(() => {
    if (!menuOpen) return;

    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMenuOpen(false);
      menuButton.current?.focus();
    };
    const closeAtDesktop = () => {
      if (window.innerWidth >= 1024) setMenuOpen(false);
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    window.addEventListener('resize', closeAtDesktop);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('resize', closeAtDesktop);
    };
  }, [menuOpen]);

  function isCurrent(href: string) {
    if (href === '/blog') return pathname === href;
    return href.startsWith('/blog') && pathname.startsWith(href);
  }

  /** Bulunulan sayfada bülten formu varsa ana sayfaya gidilmez. */
  function goToNewsletter(event: MouseEvent) {
    setMenuOpen(false);
    const form = document.getElementById('blog-bulten');
    if (!form) return;
    event.preventDefault();
    // Menü kapanırken kaldırılan kaydırma kilidinden sonra çalışmalı.
    window.requestAnimationFrame(() => {
      form.scrollIntoView();
      form
        .querySelector<HTMLInputElement>('input[type="email"]')
        ?.focus({ preventScroll: true });
    });
  }

  function toggleTheme() {
    const root = document.documentElement;
    const dark = !root.classList.contains('dark');
    root.classList.toggle('dark', dark);
    root.dataset.publicTheme = dark ? 'dark' : 'light';
    window.localStorage.setItem('academic_public_theme_v1', dark ? 'dark' : 'light');

    syncThemeColor();
  }

  // "Muhammed Akan Blog" iki satıra bölünür; farklı bir ad olduğu gibi yazılır.
  const split = settings.siteName === `${settings.authorName} Blog`;
  const iconButton =
    'blog-focus-ring h-11 w-11 items-center justify-center rounded-full text-blog-ink transition-colors hover:text-blog-link';

  return (
    <header className="relative z-50">
      <a
        href="#blog-content"
        className="blog-focus-ring sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-[70] focus:rounded-lg focus:bg-blog-green focus:px-4 focus:py-2 focus:text-base focus:font-bold focus:text-blog-on-green"
      >
        İçeriğe geç
      </a>

      <div
        className={`blog-container flex h-[var(--blog-header-height)] items-center gap-1 lg:gap-7 ${
          menuOpen ? 'max-lg:bg-blog-bg' : ''
        }`}
      >
        <Link
          href="/blog"
          onClick={() => setMenuOpen(false)}
          className="blog-focus-ring flex min-w-0 items-center gap-2.5 rounded-lg sm:gap-3"
          aria-label={`${settings.siteName} ana sayfa`}
        >
          <span
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-blog-green text-blog-on-green"
            aria-hidden="true"
          >
            <Leaf className="h-6 w-6" strokeWidth={1.7} />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="blog-article-title block text-[clamp(0.875rem,4.4vw,1.125rem)] sm:text-[1.3125rem]">
              {split ? settings.authorName : settings.siteName}
            </span>
            {split ? (
              <span className="block text-base leading-tight text-blog-muted">blog</span>
            ) : null}
          </span>
        </Link>

        <nav className="ml-auto hidden items-center gap-x-7 lg:flex" aria-label="Blog ana menüsü">
          {headerItems.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              target={item.openInNewTab ? '_blank' : undefined}
              rel={item.openInNewTab ? 'noopener noreferrer' : undefined}
              aria-current={isCurrent(item.href) ? 'page' : undefined}
              className="blog-focus-ring inline-flex min-h-11 items-center rounded text-[1.0625rem] font-bold text-blog-ink transition-colors hover:text-blog-link aria-[current=page]:text-blog-link"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex shrink-0 items-center lg:ml-0">
          <Link
            href="/blog/ara"
            onClick={() => setMenuOpen(false)}
            className={`inline-flex ${iconButton}`}
            aria-label="Blogda ara"
          >
            <Search className="h-[1.35rem] w-[1.35rem]" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            className={`hidden lg:inline-flex ${iconButton}`}
            aria-label="Renk temasını değiştir"
            title="Renk temasını değiştir"
          >
            <Moon className="h-[1.35rem] w-[1.35rem] dark:hidden" aria-hidden="true" />
            <Sun className="hidden h-[1.35rem] w-[1.35rem] dark:block" aria-hidden="true" />
          </button>
          {newsletterOpen ? (
            <Link
              href="/blog#blog-bulten"
              onClick={goToNewsletter}
              className="blog-focus-ring blog-button blog-button--primary ml-2 hidden min-h-11 px-5 text-base xl:inline-flex"
            >
              Bültene abone olun
            </Link>
          ) : null}
          <button
            ref={menuButton}
            type="button"
            className={`inline-flex lg:hidden ${iconButton}`}
            aria-label={menuOpen ? 'Blog menüsünü kapat' : 'Blog menüsünü aç'}
            aria-controls="blog-mobile-navigation"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Blog menüsünü kapat"
            className="fixed inset-0 z-[-1] cursor-default bg-black/30 lg:hidden"
            onClick={() => setMenuOpen(false)}
          />
          <div
            id="blog-mobile-navigation"
            className="absolute inset-x-0 top-full max-h-[calc(100dvh-6rem)] overflow-y-auto border-b border-blog-line bg-blog-bg px-[1.125rem] pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2 shadow-xl shadow-black/15 sm:px-8 lg:hidden"
          >
            <nav aria-label="Mobil blog menüsü">
              <ul>
                {headerItems.map((item) => (
                  <li key={item.id} className="border-b border-blog-line">
                    <Link
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      target={item.openInNewTab ? '_blank' : undefined}
                      rel={item.openInNewTab ? 'noopener noreferrer' : undefined}
                      aria-current={isCurrent(item.href) ? 'page' : undefined}
                      className="blog-focus-ring flex min-h-14 items-center justify-between py-3 text-lg font-bold text-blog-ink aria-[current=page]:text-blog-link"
                    >
                      {item.label}
                      {item.openInNewTab ? <span aria-hidden="true">↗</span> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <form action="/blog/ara" role="search" onSubmit={() => setMenuOpen(false)} className="mt-6">
              <BlogSearchField id="blog-mobile-search" />
            </form>

            <div className="mt-5 flex flex-wrap gap-2.5">
              {newsletterOpen ? (
                <Link
                  href="/blog#blog-bulten"
                  onClick={goToNewsletter}
                  className="blog-focus-ring blog-button blog-button--primary"
                >
                  Bültene abone olun
                </Link>
              ) : null}
              <button
                type="button"
                onClick={toggleTheme}
                className="blog-focus-ring blog-button blog-button--outline"
              >
                <Moon className="h-5 w-5 dark:hidden" aria-hidden="true" />
                <Sun className="hidden h-5 w-5 dark:block" aria-hidden="true" />
                <span className="dark:hidden">Koyu tema</span>
                <span className="hidden dark:inline">Açık tema</span>
              </button>
            </div>
          </div>
        </>
      ) : null}
    </header>
  );
}
