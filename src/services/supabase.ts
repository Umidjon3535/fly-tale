/**
 * Supabase sozlamalari. Kalit — ochiq "publishable" kalit: brauzerda ko'rinishi xavfsiz,
 * ma'lumotlar Row Level Security (RLS) bilan himoyalangan: mehmon faqat chop etilganlarni o'qiydi,
 * yozish — faqat admins jadvalidagi foydalanuvchilarga.
 *
 * Asosiy sayt SDK'siz, oddiy REST so'rovi bilan o'qiydi (bundle yengil qoladi).
 */
export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';
export const SUPABASE_KEY = (import.meta.env.VITE_SUPABASE_KEY as string | undefined) ?? '';
export const supabaseEnabled = Boolean(SUPABASE_URL && SUPABASE_KEY);

/** Chop etilgan yozuvlarning `data` maydonini qaytaradi (places / partners jadvallari) */
export async function fetchPublished<T>(table: 'places' | 'partners', timeoutMs = 6000): Promise<T[]> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=data&published=is.true&order=id`, {
    headers: { apikey: SUPABASE_KEY },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`Supabase ${table}: ${res.status}`);
  const rows = (await res.json()) as { data: T }[];
  return rows.map((r) => r.data);
}
