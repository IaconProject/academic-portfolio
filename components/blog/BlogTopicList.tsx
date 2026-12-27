import Link from 'next/link';
import { getPublishedTopics } from '@/lib/blog/repository';
import type { BlogCategory } from '@/lib/blog/types';
import { BlogCategoryIcon } from './BlogCategoryIcon';

/** Yazısı olmayan konunun sayfası boştur; ona bağlantı verilmez. */
export async function BlogTopicList({
  categories,
}: {
  categories: BlogCategory[];
}) {
  const published = await getPublishedTopics();
  // Altı konu 3+3, beş ve daha azı tek satır durur.
  const columns =
    categories.length === 5
      ? 'lg:grid-cols-5'
      : categories.length === 4 || categories.length > 6
        ? 'lg:grid-cols-4'
        : 'lg:grid-cols-3';

  return (
    <ul className={`grid grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-3 ${columns}`}>
      {categories.map((category) => {
        const content = (
          <>
            <span className="grid h-[3.75rem] w-[3.75rem] place-items-center rounded-full bg-blog-sage-soft text-blog-green">
              <BlogCategoryIcon icon={category.icon} className="h-8 w-8" />
            </span>
            <span className="mt-3 block text-[1.1875rem] font-bold leading-tight">
              {category.name}
            </span>
            {category.description ? (
              <span className="mt-1.5 hidden text-base leading-[1.45] text-blog-muted sm:block">
                {category.description}
              </span>
            ) : null}
          </>
        );
        return (
          <li key={category.id}>
            {published.categories.has(category.id) ? (
              <Link
                href={`/blog/kategori/${category.slug}`}
                className="blog-focus-ring block h-full rounded-lg text-blog-ink transition-colors hover:text-blog-link"
              >
                {content}
              </Link>
            ) : (
              content
            )}
          </li>
        );
      })}
    </ul>
  );
}
