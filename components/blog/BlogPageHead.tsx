import type { CSSProperties, ReactNode } from 'react';
import { BlogCover } from './BlogCover';

/** Başlık alanının arkasındaki yeşil zemin; üst menünün altına da uzanır. */
export function BlogHeadBackdrop() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1248 560"
      preserveAspectRatio="none"
      className="pointer-events-none absolute bottom-px left-0 -z-10 hidden h-[calc(100%+var(--blog-header-height)-1px)] w-full fill-blog-wave opacity-60 lg:block"
    >
      <path d="M820 0C770 60 700 90 700 200S640 420 560 560H1248V0Z" />
    </svg>
  );
}

export function BlogWave({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1248 120"
      preserveAspectRatio="none"
      className={`pointer-events-none block h-[3.75rem] w-full lg:h-[6.875rem] ${className}`}
    >
      <path
        d="M0 70C180 -10 380 20 620 66S1040 120 1248 52V100H0Z"
        className="fill-blog-wave opacity-[0.55]"
      />
      <path
        d="M0 92C200 20 420 60 640 84S1060 110 1248 78V121H0Z"
        className="fill-blog-bg"
      />
    </svg>
  );
}

/**
 * Türkçede uzun sözcükler dar ekranda tiresiz bölünür. Başlık, en uzun sözcüğü
 * satıra sığacak kadar küçülür.
 */
export function BlogPageTitle({ children }: { children: string }) {
  const longest = Math.max(...children.split(/\s+/).map((word) => word.length));
  return (
    <h1
      className="blog-article-title blog-page-title"
      style={{ '--blog-longest-word': longest } as CSSProperties}
    >
      {children}
    </h1>
  );
}

export function BlogPageHead({
  cover,
  illustration,
  coverAlt = '',
  size = 'page',
  children,
}: {
  cover?: string;
  illustration: string;
  coverAlt?: string;
  size?: 'page' | 'article';
  children: ReactNode;
}) {
  return (
    <div className="relative isolate">
      <BlogHeadBackdrop />
      <div className="blog-container grid grid-cols-1 items-center gap-x-12 gap-y-7 pt-2 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:pt-4">
        {/* Başlık boyu bu sütunun genişliğine göre hesaplanır. */}
        <div className="min-w-0 [container-type:inline-size]">{children}</div>
        <BlogCover
          src={cover}
          alt={coverAlt}
          illustration={illustration}
          eager
          sizes="(max-width: 1023px) 100vw, 500px"
          className={`h-[14.5rem] w-full rounded-[0.875rem] rounded-tl-[5rem] sm:h-72 lg:rounded-tl-[10.5rem] ${
            size === 'article' ? 'lg:h-[24rem]' : 'lg:h-[18.75rem]'
          }`}
        />
      </div>
      <BlogWave className={size === 'article' ? 'mt-1' : 'mt-1 lg:-mt-4'} />
    </div>
  );
}
