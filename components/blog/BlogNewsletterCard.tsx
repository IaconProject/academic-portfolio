import { BlogNewsletterForm } from './BlogNewsletterForm';

export function BlogNewsletterCard({
  id,
  heading = 'Yeni yayınlardan haberdar olun',
  description = 'Yeni incelemeler yayımlandığında e-posta ile bilgilendirilirsiniz.',
  source,
  postId,
}: {
  /** Üst menüdeki abonelik düğmesi `bulten` kimliğini arar. */
  id?: string;
  heading?: string;
  description?: string;
  source: string;
  postId?: string;
}) {
  return (
    <section id={id} className="blog-container scroll-mt-6">
      <div className="blog-panel grid grid-cols-1 items-center gap-x-12 gap-y-6 p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:p-9 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)_auto]">
        <div>
          <h2 className="blog-article-title text-[1.75rem] leading-[1.2]">
            {heading}
          </h2>
          {description ? (
            <p className="mt-2 text-blog-muted">
              {/* "e-posta" satır sonunda tireden bölünmesin. */}
              {description.split(/(e-posta\S*)/i).map((part, index) =>
                index % 2 ? (
                  <span key={index} className="whitespace-nowrap">
                    {part}
                  </span>
                ) : (
                  part
                )
              )}
            </p>
          ) : null}
        </div>
        <BlogNewsletterForm source={source} postId={postId} />
        <svg
          aria-hidden="true"
          viewBox="0 0 260 130"
          fill="none"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="hidden w-[12.5rem] stroke-blog-green xl:block"
        >
          <path d="M8 122h244M58 82h144M66 82v40M194 82v40M100 82V44h60v38M92 82h76M108 54h28M108 62h18M130 0v16M116 28a14 12 0 0 1 28 0ZM178 82V66h14v16M182 66c-2-10 2-16 3-22 3 6 5 14 2 22M30 122l-4-22h24l-4 22M38 100c0-20-14-22-16-36 14 4 18 16 16 28 0-16 8-24 18-28-2 16-12 20-18 36M224 122l-4-22h24l-4 22M232 100c0-22-12-26-12-40 12 6 14 18 12 30 2-14 8-20 16-24 0 14-10 18-16 34" />
        </svg>
      </div>
    </section>
  );
}
