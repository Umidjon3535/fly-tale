import { fetchPublished, supabaseEnabled } from '../services/supabase';
import type { Place } from './types';

/**
 * Ma'lumot manbai abstraksiyasi.
 * Hozir statik places.json ishlatiladi. Keyinchalik bazaga (REST/GraphQL/Supabase va h.k.)
 * o'tish uchun faqat yangi PlacesSource yozib, `placesSource` ni almashtirish kifoya —
 * komponentlar faqat `loadPlaces()` bilan ishlaydi.
 */
export interface PlacesSource {
  getAll(): Promise<Place[]>;
}

export const jsonSource: PlacesSource = {
  async getAll() {
    // Dinamik import — JSON alohida bo'lak (chunk) bo'lib yuklanadi
    const mod = await import('./places.json');
    return mod.default as Place[];
  },
};

/** Misol: kelajakdagi API manbai. VITE_PLACES_API_URL berilsa, avtomatik ishlatiladi. */
export function httpSource(url: string): PlacesSource {
  return {
    async getAll() {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Places API xatosi: ${res.status}`);
      return (await res.json()) as Place[];
    },
  };
}

/**
 * Supabase manbai (admin panelda tahrirlanadigan joylar). Baza bo'sh bo'lsa yoki javob bermasa —
 * statik places.json ishlatiladi, shuning uchun sayt hech qachon bo'sh qolmaydi.
 */
export const supabaseSource: PlacesSource = {
  async getAll() {
    try {
      const rows = await fetchPublished<Place>('places');
      if (rows.length > 0) return rows;
    } catch (e) {
      console.warn('Supabase mavjud emas, places.json ishlatiladi', e);
    }
    return jsonSource.getAll();
  },
};

const apiUrl = import.meta.env.VITE_PLACES_API_URL as string | undefined;
export const placesSource: PlacesSource = apiUrl ? httpSource(apiUrl) : supabaseEnabled ? supabaseSource : jsonSource;

let cache: Promise<Place[]> | null = null;
export function loadPlaces(): Promise<Place[]> {
  if (!cache) cache = placesSource.getAll().catch((e) => {
    cache = null;
    throw e;
  });
  return cache;
}
