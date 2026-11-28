import { useEffect, useState } from 'react';
import { getUsdRate, setUsdRate } from '../lib/tripCost';

/** O'zbekiston Markaziy banki rasmiy kursi (CORS ochiq) */
const CBU_URL = 'https://cbu.uz/uz/arkhiv-kursov-valyut/json/USD/';
const CACHE_KEY = 'tg:usdRate';
const TTL = 12 * 3600 * 1000;

export interface UsdRate {
  rate: number;
  /** Kurs sanasi (CBU formatida, masalan "28.11.2026") yoki null — zaxira kurs */
  date: string | null;
}

interface Cached extends UsdRate {
  at: number;
}

function readCache(): Cached | null {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as Cached | null;
    return c && c.rate > 0 ? c : null;
  } catch {
    return null;
  }
}

export async function fetchUsdRate(signal?: AbortSignal): Promise<UsdRate | null> {
  const res = await fetch(CBU_URL, { signal });
  if (!res.ok) return null;
  const data = (await res.json()) as { Rate?: string; Date?: string }[];
  const rate = Number(data?.[0]?.Rate);
  if (!(rate > 1000 && rate < 1_000_000)) return null;
  return { rate, date: data[0].Date ?? null };
}

/** Kursni yuklaydi va tripCost'ga o'rnatadi. Komponent qayta chizilishi uchun holat qaytaradi. */
export function useUsdRate(): UsdRate {
  const [value, setValue] = useState<UsdRate>(() => {
    const c = readCache();
    if (c) setUsdRate(c.rate);
    return c ?? { rate: getUsdRate() ?? 0, date: null };
  });

  useEffect(() => {
    const c = readCache();
    if (c && Date.now() - c.at < TTL) return;
    const ctrl = new AbortController();
    fetchUsdRate(ctrl.signal)
      .then((r) => {
        if (!r) return;
        setUsdRate(r.rate);
        setValue(r);
        localStorage.setItem(CACHE_KEY, JSON.stringify({ ...r, at: Date.now() } satisfies Cached));
      })
      .catch(() => {
        /* tarmoq yo'q — zaxira kurs qoladi */
      });
    return () => ctrl.abort();
  }, []);

  return value;
}
