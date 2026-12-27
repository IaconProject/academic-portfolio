import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

/** Bülten onayı ve abonelikten ayrılma gibi tek iletilik sayfalar. */
export function BlogNotice({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <main
      id="blog-content"
      className="blog-container flex flex-1 items-center justify-center py-14 lg:py-20"
    >
      <section className="blog-panel w-full max-w-xl p-7 text-center sm:p-11">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-blog-sage-soft text-blog-green">
          <Icon className="h-8 w-8" strokeWidth={1.6} aria-hidden="true" />
        </span>
        <h1 className="blog-article-title mt-5 text-[1.875rem] leading-[1.2] sm:text-[2.125rem]">
          {title}
        </h1>
        <p className="mx-auto mt-3 max-w-md text-blog-muted">{description}</p>
        {children}
      </section>
    </main>
  );
}
