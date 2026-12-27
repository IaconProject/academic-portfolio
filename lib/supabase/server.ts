import 'server-only';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// `.env.example` kopyalanıp doldurulmadığında var olmayan bir sunucuya
// bağlanmayı denemek yerine yerel örnek veriyle çalış.
const isPlaceholderUrl = supabaseUrl.includes('your-project');

export const isServerSupabaseConfigured = Boolean(
  supabaseUrl && !isPlaceholderUrl && (serviceRoleKey || anonKey)
);

export const hasSupabaseServiceRole = Boolean(
  isServerSupabaseConfigured && serviceRoleKey
);

export const serverSupabase = isServerSupabaseConfigured
  ? createClient(supabaseUrl, serviceRoleKey || anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  : null;
