import 'server-only';

import { normalizePath } from './seo';
import { serverSupabase } from './supabase/server';

/**
 * Yayınlanmış bir adres değiştiğinde eski adresi 308 ile yenisine bağlar.
 * Yeni adres daha önce başka yere yönleniyorsa o kayıt silinir; aksi hâlde
 * A→B→A yeniden adlandırması yönlendirme döngüsü bırakır.
 */
export async function recordPathRedirect(
  from: string,
  to: string,
  reason = 'Slug değişikliği',
): Promise<void> {
  const fromPath = normalizePath(from);
  const toPath = normalizePath(to);
  if (!serverSupabase || fromPath === toPath) return;

  const removed = await serverSupabase
    .from('seo_redirects')
    .delete()
    .eq('from_path', toPath);
  const updatedAt = new Date().toISOString();
  // Eski adrese işaret eden kayıtları doğrudan yeni adrese taşı (zincir olmasın).
  const flattened = await serverSupabase
    .from('seo_redirects')
    .update({ to_path: toPath, updated_at: updatedAt })
    .eq('to_path', fromPath);
  const saved = await serverSupabase.from('seo_redirects').upsert(
    {
      from_path: fromPath,
      to_path: toPath,
      status_code: 308,
      reason,
      is_active: true,
      updated_at: updatedAt,
    },
    { onConflict: 'from_path' },
  );
  const error = removed.error || flattened.error || saved.error;
  if (error) {
    // İçerik kaydedildi; yönlendirme eksikliği kaydı geri almayı gerektirmez.
    console.error(`Yönlendirme kaydedilemedi: ${fromPath} → ${toPath}`, error);
  }
}
