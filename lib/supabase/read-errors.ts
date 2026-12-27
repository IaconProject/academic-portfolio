interface PostgrestLikeError {
  code?: string;
  message?: string;
}

/** Migration henüz uygulanmamış: PostgREST şema önbelleği veya Postgres. */
export function isMissingTableError(error: unknown): boolean {
  const code = (error as PostgrestLikeError | null)?.code;
  return code === 'PGRST205' || code === '42P01';
}

/**
 * Okuma hatasını sessizce boş/demo içeriğe çevirmek yerine yükseltir.
 * ISR ve `unstable_cache` hata aldığında son başarılı sürümü sunmaya devam
 * eder; yutulan hata ise yanlış içeriği 200 koduyla dizine sokar.
 */
export function assertRead(error: unknown, source: string): void {
  if (!error) return;
  const { code, message } = error as PostgrestLikeError;
  throw new Error(
    `Supabase okuma hatası (${source}): ${[code, message].filter(Boolean).join(' ')}`,
  );
}
