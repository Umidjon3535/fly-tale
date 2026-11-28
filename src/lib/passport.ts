import { COUNTRY_CONTINENT } from '../data/countries';
import type { Continent, Journey, L10n, Place } from '../data/types';
import { distanceKm, type LatLng } from './geo';

export interface PassportStats {
  visited: Place[];
  countries: string[];
  continents: Continent[];
  unesco: number;
  /** Uydan har bir joygacha bo'lgan masofalar yig'indisi (borib-kelish emas, bir tomonga) */
  km: number;
  /** Eng uzoq joy */
  farthest: { place: Place; km: number } | null;
}

export function passportStats(places: Place[], visitedIds: string[], home: LatLng): PassportStats {
  const visited = visitedIds.map((id) => places.find((p) => p.id === id)).filter((p): p is Place => !!p);
  const countries = [...new Set(visited.map((p) => p.country))];
  const continents = [...new Set(countries.map((c) => COUNTRY_CONTINENT[c]).filter(Boolean))];
  let km = 0;
  let farthest: PassportStats['farthest'] = null;
  for (const p of visited) {
    const d = distanceKm(home, p);
    km += d;
    if (!farthest || d > farthest.km) farthest = { place: p, km: d };
  }
  return { visited, countries, continents, unesco: visited.filter((p) => p.unesco).length, km, farthest };
}

export interface Badge {
  id: string;
  icon: string;
  name: L10n;
  /** 0..1 */
  progress: number;
  /** "3 / 10" kabi */
  label: string;
}

const pct = (n: number, of: number) => (of ? Math.min(1, n / of) : 0);
const frac = (n: number, of: number) => `${Math.min(n, of)} / ${of}`;

export function badges(places: Place[], s: PassportStats, journeys: Journey[], quizBest: number): Badge[] {
  const uzAll = places.filter((p) => p.country === 'UZ').length;
  const uzSeen = s.visited.filter((p) => p.country === 'UZ').length;
  const visitedSet = new Set(s.visited.map((p) => p.id));
  const list: Badge[] = [
    { id: 'first', icon: '🛫', name: { uz: 'Birinchi qadam', ru: 'Первый шаг', en: 'First step' }, progress: pct(s.visited.length, 1), label: frac(s.visited.length, 1) },
    { id: 'uz5', icon: '🕌', name: { uz: 'Vatanni kashf etuvchi', ru: 'Открыватель родины', en: 'Home explorer' }, progress: pct(uzSeen, 5), label: frac(uzSeen, 5) },
    { id: 'uzAll', icon: '🇺🇿', name: { uz: 'O‘zbekiston bilimdoni', ru: 'Знаток Узбекистана', en: 'Uzbekistan expert' }, progress: pct(uzSeen, uzAll), label: frac(uzSeen, uzAll) },
    { id: 'countries10', icon: '🌍', name: { uz: '10 ta mamlakat', ru: '10 стран', en: '10 countries' }, progress: pct(s.countries.length, 10), label: frac(s.countries.length, 10) },
    { id: 'continents', icon: '🧭', name: { uz: 'Barcha qit’alar', ru: 'Все континенты', en: 'All continents' }, progress: pct(s.continents.length, 6), label: frac(s.continents.length, 6) },
    { id: 'unesco10', icon: '🏛️', name: { uz: 'UNESCO ixlosmandi', ru: 'Ценитель ЮНЕСКО', en: 'UNESCO fan' }, progress: pct(s.unesco, 10), label: frac(s.unesco, 10) },
    { id: 'quiz', icon: '🧠', name: { uz: 'Viktorina ustasi (9+)', ru: 'Мастер викторины (9+)', en: 'Quiz master (9+)' }, progress: pct(quizBest, 9), label: frac(quizBest, 9) },
  ];
  for (const j of journeys) {
    const done = j.stops.filter((id) => visitedSet.has(id)).length;
    list.push({ id: 'j-' + j.id, icon: '🐪', name: j.name, progress: pct(done, j.stops.length), label: frac(done, j.stops.length) });
  }
  return list;
}
