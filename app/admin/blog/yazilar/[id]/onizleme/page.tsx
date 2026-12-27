import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Eye } from 'lucide-react';
import { BlogCover } from '@/components/blog/BlogCover';
import {
  renderAcademicHtml,
  shouldNumberSections,
  sourceAnchor,
  sourceSummary,
} from '@/lib/blog/academic';
import { renderBlogContentHtml } from '@/lib/blog/content';
import { blogFontVariables } from '@/lib/blog/fonts';
import { postIllustration } from '@/lib/blog/illustrations';
import { renderBlogMath } from '@/lib/blog/math';
import { requireBlogIdentity } from '@/lib/blog-auth';

export const dynamic = 'force-dynamic';

export default async function BlogDraftPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const identity = await requireBlogIdentity({
    roles: ['owner', 'editor', 'author', 'viewer'],
  });
  const { data: post, error } = await identity.client
    .from('blog_posts')
    .select('*, category:blog_categories(name, slug), series:blog_series(title, slug), cover_asset:blog_assets(bucket_id, object_path, alt_text), sources:blog_post_sources(*)')
    .eq('id', id)
    .maybeSingle();
  if (error || !post) notFound();

  const coverUrl =
    post.cover_asset?.object_path && post.cover_asset?.bucket_id
      ? identity.client.storage
          .from(post.cover_asset.bucket_id)
          .getPublicUrl(post.cover_asset.object_path).data.publicUrl
      : post.cover_image_url || '';

  const sources = [...(post.sources || [])]
    .sort((left, right) => (left.sort_order ?? 0) - (right.sort_order ?? 0))
    .map((source) => ({
      id: source.id,
      citationKey: source.citation_key,
      title: source.title,
      authors: source.authors || [],
      publisher: source.publisher || '',
      publicationYear: source.publication_year || undefined,
      sortOrder: source.sort_order ?? 0,
    }));
  const numbered = shouldNumberSections(
    Array.isArray(post.table_of_contents) ? post.table_of_contents : []
  );

  return (
    <main className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-100 p-4 text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
        <p className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.14em]">
          <Eye className="h-4 w-4" /> Yönetici önizlemesi · indekslenmez
        </p>
        <Link
          href={`/admin/blog/yazilar/${id}`}
          className="inline-flex items-center gap-1.5 text-xs font-black"
        >
          <ArrowLeft className="h-4 w-4" /> Editöre dön
        </Link>
      </div>

      <article
        className={`${blogFontVariables} blog-theme overflow-hidden [&_.blog-sidenotes]:!hidden rounded-[1.125rem] border border-blog-line bg-blog-bg text-blog-ink`}
      >
        <header className="px-5 pt-8 sm:px-10 sm:pt-12">
          <p className="text-base font-bold text-blog-link">
            {post.category?.name || 'Blog yazısı'} · {post.status}
          </p>
          <h1 className="blog-article-title blog-page-title mt-3">
            {post.title}
          </h1>
          {post.subtitle ? (
            <p className="mt-4 text-xl text-blog-muted">{post.subtitle}</p>
          ) : null}
        </header>
        <div className="px-5 pt-7 sm:px-10">
          <BlogCover
            src={coverUrl}
            alt={post.cover_image_alt || post.title}
            illustration={postIllustration(post)}
            eager
            className="h-60 rounded-[0.875rem] rounded-tl-[5rem] sm:h-96 sm:rounded-tl-[10.5rem]"
          />
        </div>
        <div className="mx-auto max-w-[49rem] px-5 py-8 sm:px-10 sm:py-12">
          {post.excerpt ? (
            <section className="mb-9 rounded-md border border-t-4 border-blog-line border-t-blog-green bg-blog-card p-5 sm:p-7">
              <h2 className="blog-article-title mb-2 text-[1.3125rem]">Özet</h2>
              <p className="blog-serif text-lg leading-[1.6]">{post.excerpt}</p>
            </section>
          ) : null}
          <div
            className={`blog-prose ${numbered ? 'blog-prose--numbered' : ''}`}
            dangerouslySetInnerHTML={{
              __html: renderBlogMath(
                renderAcademicHtml(
                  renderBlogContentHtml(
                    post.content_html || '',
                    post.content_text || ''
                  ),
                  sources
                )
              ),
            }}
          />
          {sources.length ? (
            <ol className="blog-serif mt-10 border-t border-blog-line pt-5 text-[1.0625rem]">
              {sources.map((source, index) => (
                <li key={source.id} id={sourceAnchor(index + 1)} className="py-1.5">
                  [{index + 1}] {sourceSummary(source)}
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      </article>
    </main>
  );
}
