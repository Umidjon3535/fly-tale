import type { L10n, Lang, Place } from '../data/types';

/** Vaqt chizig'i chegaralari */
export const YEAR_MIN = -3000;
export const YEAR_MAX = new Date().getFullYear();

/**
 * Slayder chiziqli emas: qadimgi ming yilliklar siqiladi, so'nggi asrlar kengroq.
 * Har bir tayanch nuqta slayderda teng masofada turadi.
 */
const STOPS = [YEAR_MIN, -500, 0, 500, 1000, 1400, 1600, 1800, 1900, YEAR_MAX];
export const SLIDER_MAX = 1000;
const SEG = SLIDER_MAX / (STOPS.length - 1);

export function yearToPos(year: number): number {
  const y = Math.max(YEAR_MIN, Math.min(YEAR_MAX, year));
  for (let i = 0; i < STOPS.length - 1; i++) {
    if (y <= STOPS[i + 1]) return Math.round((i + (y - STOPS[i]) / (STOPS[i + 1] - STOPS[i])) * SEG);
  }
  return SLIDER_MAX;
}

export function posToYear(pos: number): number {
  const p = Math.max(0, Math.min(SLIDER_MAX, pos));
  const i = Math.min(STOPS.length - 2, Math.floor(p / SEG));
  const y = STOPS[i] + ((p - i * SEG) / SEG) * (STOPS[i + 1] - STOPS[i]);
  // Qadimgi davrda 50 yillik, keyin 10 yillik qadam
  const step = y < 0 ? 50 : y < 1800 ? 10 : 1;
  return Math.round(y / step) * step;
}

export interface Era {
  id: string;
  name: L10n;
  range: [number, number];
}

export const ERAS: Era[] = [
  { id: 'ancient', name: { uz: 'Qadimgi dunyo', ru: 'Древний мир', en: 'Ancient world' }, range: [YEAR_MIN, -1] },
  { id: 'classical', name: { uz: 'Antik davr', ru: 'Античность', en: 'Classical era' }, range: [-800, 500] },
  { id: 'medieval', name: { uz: 'O‘rta asrlar', ru: 'Средние века', en: 'Middle Ages' }, range: [500, 1370] },
  { id: 'timurid', name: { uz: 'Temuriylar davri', ru: 'Эпоха Тимуридов', en: 'Timurid era' }, range: [1370, 1507] },
  { id: 'early-modern', name: { uz: 'Yangi davr', ru: 'Новое время', en: 'Early modern' }, range: [1500, 1800] },
  { id: 'xix', name: { uz: 'XIX asr', ru: 'XIX век', en: '19th century' }, range: [1800, 1899] },
  { id: 'modern', name: { uz: 'XX–XXI asrlar', ru: 'XX–XXI века', en: '20th–21st c.' }, range: [1900, YEAR_MAX] },
];

/** Joy tanlangan davr bilan kesishadimi (tabiat obyektlari — yo'q) */
export function inYears(place: Place, [from, to]: [number, number]): boolean {
  if (!place.years) return false;
  const start = place.years[0];
  const end = place.years[1] ?? YEAR_MAX;
  return start <= to && end >= from;
}

const BC: Record<Lang, (n: number) => string> = {
  uz: (n) => `mil. avv. ${n}`,
  ru: (n) => `${n} до н. э.`,
  en: (n) => `${n} BC`,
};

export function formatYear(year: number, lang: Lang): string {
  if (year < 0) return BC[lang](Math.abs(year));
  if (year >= YEAR_MAX) return lang === 'uz' ? 'hozir' : lang === 'ru' ? 'сейчас' : 'now';
  return String(year);
}

export const formatYears = ([from, to]: [number, number], lang: Lang) => `${formatYear(from, lang)} — ${formatYear(to, lang)}`;

/** Joyning eng erta yili bo'yicha xronologik tartib (null — oxirida) */
export const byYear = (a: Place, b: Place) => (a.years?.[0] ?? Infinity) - (b.years?.[0] ?? Infinity);
