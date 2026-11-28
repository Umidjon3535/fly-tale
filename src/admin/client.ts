import { createClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from '../services/supabase';

/** Faqat admin panel uchun to'liq Supabase klienti (kirish/sessiya, yozish) */
export const supabase = createClient(SUPABASE_URL || 'https://invalid.local', SUPABASE_KEY || 'missing', {
  auth: { persistSession: true, storageKey: 'flytale-admin' },
});
