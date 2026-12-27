import 'server-only';

import { revalidatePath, revalidateTag } from 'next/cache';
import { recordPathRedirect } from '@/lib/seo-redirects';

export function revalidateBlogPublication() {
  // Arşiv ve konu sayfaları dinamiktir; `max` profili kaydeden kişiye ilk
  // açılışta eski listeyi gösterir. Bu yüzden veri hemen geçersiz kılınır.
  revalidateTag('blog', { expire: 0 });
  revalidatePath('/blog', 'layout');
  revalidatePath('/blog/feed.xml');
  revalidatePath('/feed.xml');
  revalidatePath('/');
}

/** Yayındaki bir blog adresi değiştiğinde eskisini 308 ile yenisine bağlar. */
export async function redirectRenamedBlogPath(
  previousPath: string | undefined,
  path: string,
): Promise<void> {
  if (!previousPath || previousPath === path) return;
  await recordPathRedirect(previousPath, path);
  revalidateTag('seo', { expire: 0 });
}
