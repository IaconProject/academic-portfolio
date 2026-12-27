import { Leaf } from 'lucide-react';

/** İki yanında yaprak ve çizgi bulunan ortalı bölüm başlığı. */
export function BlogSectionHeading({
  heading,
  description,
}: {
  heading: string;
  description?: string;
}) {
  return (
    <div className="mb-6 text-center">
      <div className="flex items-center gap-3 sm:gap-4">
        <span className="h-px flex-1 bg-blog-sage" aria-hidden="true" />
        <Leaf className="h-5 w-5 shrink-0 text-blog-green" strokeWidth={1.7} aria-hidden="true" />
        <h2 className="blog-article-title text-2xl leading-tight text-blog-ink sm:text-[1.875rem]">
          {heading}
        </h2>
        <Leaf className="h-5 w-5 shrink-0 -scale-x-100 text-blog-green" strokeWidth={1.7} aria-hidden="true" />
        <span className="h-px flex-1 bg-blog-sage" aria-hidden="true" />
      </div>
      {description ? (
        <p className="mt-2 text-blog-muted">{description}</p>
      ) : null}
    </div>
  );
}
