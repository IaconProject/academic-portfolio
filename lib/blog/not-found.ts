import 'server-only';

import { notFound, permanentRedirect } from 'next/navigation';
import { resolveRedirectPath } from '@/lib/seo-repository';

/** Adres değiştiyse yenisine 308, hiç yoksa gerçek 404. */
export async function redirectOrNotFound(path: string): Promise<never> {
  const target = await resolveRedirectPath(path);
  if (target && target !== path) permanentRedirect(target);
  notFound();
}
