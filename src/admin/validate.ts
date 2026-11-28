import { COUNTRY_CONTINENT } from '../data/countries';
import { CATEGORIES, LANGS, type L10n, type Partner, type Place } from '../data/types';
import { travel } from '../lib/tripCost';

const filled = (v: L10n | null | undefined) => !!v && LANGS.every((l) => typeof v[l] === 'string' && v[l].trim().length > 0);

export interface Issues {
  errors: string[];
  /** Saqlashga to'sqinlik qilmaydi, lekin e'tibor kerak */
  warnings: string[];
}

export function validatePlace(p: Place): Issues {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!/^[a-z0-9-]+$/.test(p.id)) errors.push('ID: faqat kichik lotin harflari, raqam va "-" (masalan, "mir-i-arab")');
  if (!filled(p.name)) errors.push('Nomi: 3 tilda to‘ldiring');
  if (!filled(p.city)) errors.push('Shahar: 3 tilda to‘ldiring');
  if (!/^[A-Z]{2}$/.test(p.country)) errors.push('Mamlakat: 2 harfli ISO kod (masalan, UZ)');
  if (!(p.lat >= -90 && p.lat <= 90)) errors.push('Kenglik (lat): −90 … 90');
  if (!(p.lng >= -180 && p.lng <= 180)) errors.push('Uzunlik (lng): −180 … 180');
  if (!CATEGORIES.includes(p.category)) errors.push('Turkum noto‘g‘ri');
  if (!filled(p.era)) errors.push('Davr: 3 tilda to‘ldiring');
  if (!filled(p.short)) errors.push('Qisqa tavsif: 3 tilda to‘ldiring');
  if (!filled(p.history)) errors.push('Tarix: 3 tilda to‘ldiring');
  if (p.facts.length < 1) errors.push('Kamida 1 ta fakt kerak');
  p.facts.forEach((f, i) => !filled(f) && errors.push(`${i + 1}-fakt: 3 tilda to‘ldiring`));
  for (const [k, label] of [['hours', 'Ish vaqti'], ['price', 'Narx'], ['bestSeason', 'Eng yaxshi mavsum']] as const) {
    const v = p[k];
    if (v !== null && !filled(v)) errors.push(`${label}: 3 tilda to‘ldiring yoki bo‘sh qoldiring`);
  }
  if (!/^[A-Z]{3}$/.test(p.airport)) errors.push('Aeroport: 3 harfli IATA kod (masalan, SKD)');
  if (!p.wikimediaQuery.trim()) errors.push('Wikimedia so‘rovi bo‘sh');
  if (p.years) {
    const [a, b] = p.years;
    if (!Number.isInteger(a)) errors.push('Yillar: boshlanish butun son bo‘lishi kerak');
    if (b !== null && (!Number.isInteger(b) || b < a)) errors.push('Yillar: tugash ≥ boshlanish bo‘lishi kerak');
  }
  if (/^[A-Z]{2}$/.test(p.country)) {
    if (!COUNTRY_CONTINENT[p.country]) warnings.push(`${p.country}: qit’a ma’lum emas (src/data/countries.ts) — qit’a filtrida ko‘rinmaydi`);
    if (!travel.countries[p.country]) warnings.push(`${p.country}: viza va narx ma’lumoti yo‘q (travel.json) — narx o‘rtacha model bilan hisoblanadi`);
  }
  return { errors, warnings };
}

export function validatePartner(p: Partner): Issues {
  const errors: string[] = [];
  if (!/^[a-z0-9-]+$/.test(p.id)) errors.push('ID: faqat kichik lotin harflari, raqam va "-"');
  if (!p.name.trim()) errors.push('Nomi bo‘sh');
  if (p.countries.length === 0) errors.push('Kamida 1 ta mamlakat (yoki * — hammasi)');
  if (p.countries.some((c) => c !== '*' && !/^[A-Z]{2}$/.test(c))) errors.push('Mamlakatlar: 2 harfli ISO kodlar, vergul bilan (masalan, TR, AE)');
  if (p.services.length === 0) errors.push('Kamida 1 ta xizmat turini belgilang');
  if (!p.telegram && !p.phone && !p.website) errors.push('Kamida bitta aloqa: Telegram, telefon yoki sayt');
  if (p.telegram && !/^[A-Za-z0-9_]{4,}$/.test(p.telegram)) errors.push('Telegram: @ belgisisiz username');
  if (p.website && !/^https:\/\//.test(p.website)) errors.push('Sayt https:// bilan boshlanishi kerak');
  return { errors, warnings: [] };
}

export const emptyL10n = (): L10n => ({ uz: '', ru: '', en: '' });

export function emptyPlace(): Place {
  return {
    id: '',
    name: emptyL10n(),
    country: 'UZ',
    city: emptyL10n(),
    lat: 0,
    lng: 0,
    category: 'historic',
    era: emptyL10n(),
    years: null,
    unesco: false,
    short: emptyL10n(),
    history: emptyL10n(),
    facts: [emptyL10n()],
    hours: null,
    price: null,
    bestSeason: null,
    airport: '',
    wikimediaQuery: '',
    tags: [],
  };
}

export function emptyPartner(): Partner {
  return { id: '', name: '', countries: [], services: [], description: emptyL10n(), phone: '', telegram: '', website: '', verified: false };
}
