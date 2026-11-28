import type { Origin, Place, TravelStyle, VisaStatus } from '../data/types';
import { TRAVEL_STYLES } from '../data/types';
import { countryTravel, estimateTrip, recommendedNights, type TripEstimate } from './tripCost';

export type VisaFilter = 'any' | 'easy';
export type StylePref = TravelStyle | 'auto';
export type NightsPref = number | 'auto';

export interface BudgetQuery {
  /** Jami byudjet, USD (barcha sayohatchilar uchun) */
  budgetUsd: number;
  origin: Origin;
  travelers: number;
  nights: NightsPref;
  style: StylePref;
  depart: Date;
  visa: VisaFilter;
  today?: Date;
}

/**
 * fits — eng yuqori narxda ham byudjetga sig'adi;
 * tight — o'rtacha narxda sig'adi, lekin qimmatroq bo'lsa yetmasligi mumkin.
 */
export type BudgetFit = 'fits' | 'tight';

export interface BudgetMatch {
  place: Place;
  fit: BudgetFit;
  style: TravelStyle;
  nights: number;
  estimate: TripEstimate;
  /** Byudjetdan qoladigan pul (eng yuqori narx bo'yicha), USD; tight bo'lsa manfiy bo'lishi mumkin */
  leftover: number;
  /** Shu byudjet bilan tejamkor uslubda necha kecha qolish mumkin (0 — umuman sig'maydi) */
  maxNights: number;
}

export interface BudgetResult {
  matches: BudgetMatch[];
  fitsCount: number;
  countries: number;
  /** Eng arzon joy (hech narsa sig'masa — qancha pul kerakligini ko'rsatish uchun) */
  cheapest: { place: Place; estimate: TripEstimate } | null;
}

/** Viza talab qilinmaydigan yoki onlayn olinadigan mamlakatlar */
export const EASY_VISA: VisaStatus[] = ['domestic', 'free', 'evisa'];

const STYLE_RANK: Record<TravelStyle, number> = { budget: 0, standard: 1, comfort: 2 };
const MAX_NIGHTS = 30;

const mid = (x: { min: number; max: number }) => (x.min + x.max) / 2;

function maxAffordableNights(q: BudgetQuery, place: Place): number {
  // Narx kechalar soniga nisbatan monoton o'sadi — ikkilik qidiruv
  let lo = 0;
  let hi = MAX_NIGHTS;
  while (lo < hi) {
    const n = Math.ceil((lo + hi) / 2);
    const e = estimateTrip({ place, origin: q.origin, nights: n, travelers: q.travelers, style: 'budget', depart: q.depart, today: q.today });
    if (e.total.max <= q.budgetUsd) lo = n;
    else hi = n - 1;
  }
  return lo;
}

export function findTrips(places: Place[], q: BudgetQuery): BudgetResult {
  const styles: TravelStyle[] = q.style === 'auto' ? [...TRAVEL_STYLES].reverse() : [q.style];
  const matches: BudgetMatch[] = [];
  let cheapest: BudgetResult['cheapest'] = null;

  for (const place of places) {
    const visa = countryTravel(place.country)?.visa ?? 'check';
    if (q.visa === 'easy' && !EASY_VISA.includes(visa)) continue;
    const nights = q.nights === 'auto' ? recommendedNights(place, q.origin) : q.nights;

    let best: BudgetMatch | null = null;
    for (const style of styles) {
      const estimate = estimateTrip({ place, origin: q.origin, nights, travelers: q.travelers, style, depart: q.depart, today: q.today });
      if (!cheapest || estimate.total.min < cheapest.estimate.total.min) cheapest = { place, estimate };
      const fit: BudgetFit | null = estimate.total.max <= q.budgetUsd ? 'fits' : mid(estimate.total) <= q.budgetUsd ? 'tight' : null;
      if (!fit) continue;
      // "auto" rejimida qimmatdan arzonga boramiz: birinchi "fits" — eng qulay uslub,
      // hech biri to'liq sig'masa — eng arzon "tight" uslub qoladi
      best = { place, fit, style, nights, estimate, leftover: q.budgetUsd - estimate.total.max, maxNights: 0 };
      if (fit === 'fits') break;
    }
    if (best) {
      best.maxNights = maxAffordableNights(q, place);
      matches.push(best);
    }
  }

  matches.sort((a, b) => {
    if (a.fit !== b.fit) return a.fit === 'fits' ? -1 : 1;
    // Byudjetdan to'liqroq foydalanadigan (uzoqroq, qiziqroq) sayohatlar oldinda;
    // ichki arzon sayohatlar ro'yxat oxirida qoladi
    if (a.leftover !== b.leftover) return a.leftover - b.leftover;
    return STYLE_RANK[b.style] - STYLE_RANK[a.style];
  });

  return {
    matches,
    fitsCount: matches.filter((m) => m.fit === 'fits').length,
    countries: new Set(matches.map((m) => m.place.country)).size,
    cheapest,
  };
}
