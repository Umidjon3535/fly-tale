import partnersRaw from '../data/partners.json';
import travelRaw from '../data/travel.json';
import type { CountryTravel, Lang, Origin, Partner, Place, TravelData, TravelStyle } from '../data/types';
import { fetchPublished, supabaseEnabled } from '../services/supabase';
import { distanceKm } from './geo';

export const travel = travelRaw as unknown as TravelData;
export let partners = partnersRaw as Partner[];

/** Hamkorlarni Supabase'dan yuklaydi (admin panelda qo'shiladi); bo'sh yoki xato bo'lsa — partners.json */
export async function loadPartners(): Promise<void> {
  if (!supabaseEnabled) return;
  try {
    const rows = await fetchPublished<Partner>('partners');
    if (rows.length > 0) partners = rows;
  } catch {
    /* partners.json qoladi */
  }
}

export interface Range {
  min: number;
  max: number;
}

export interface TripInput {
  place: Place;
  origin: Origin;
  nights: number;
  travelers: number;
  style: TravelStyle;
  /** Jo'nash sanasi (mavsum va bron muddati uchun). Berilmasa — 30 kundan keyin. */
  depart?: Date;
  /** Hisob-kitob "bugun"i (testlar uchun) */
  today?: Date;
}

export type CostKey = 'transport' | 'hotel' | 'food' | 'transfer' | 'entry' | 'visa' | 'insurance' | 'contingency';

export interface TripEstimate {
  /** flight — samolyot, ground — poyezd/avtomobil */
  mode: 'flight' | 'ground';
  km: number;
  /** Bir kishi uchun borib-kelish */
  transportPerPerson: Range;
  /** Narx yo'nalishlar jadvalidan olindimi (aks holda masofa modeli) */
  fareFromTable: boolean;
  /** Toshkentgacha ichki reys qo'shildimi */
  feeder: boolean;
  rooms: number;
  days: number;
  /** Bir kishi uchun bir kunlik ovqat + mahalliy transport */
  dailyPerPerson: number;
  hotelPerNight: number;
  /** Mavsum koeffitsienti (aviachipta va mehmonxona) */
  seasonK: number;
  /** Bron muddati koeffitsienti (aviachipta) */
  leadK: number;
  /** Viza to'lovi noma'lum */
  visaUnknown: boolean;
  costs: Record<CostKey, Range>;
  total: Range;
  perPerson: Range;
  /** Taxminiy yo'l vaqti (soat), bir tomonga */
  travelHours: number;
  country: CountryTravel | undefined;
}

const DAY = 86400000;
const round5 = (n: number) => Math.round(n / 5) * 5;
const r = (min: number, max: number): Range => ({ min: round5(min), max: round5(max) });
const fixed = (n: number): Range => r(n, n);
const ZERO: Range = { min: 0, max: 0 };
const add = (...rs: Range[]): Range => rs.reduce((a, b) => ({ min: a.min + b.min, max: a.max + b.max }), ZERO);
const mul = (x: Range, k: number): Range => r(x.min * k, x.max * k);

export function countryTravel(code: string): CountryTravel | undefined {
  return travel.countries[code];
}

/** Masofa va joy turiga qarab tavsiya etiladigan tunlar soni */
export function recommendedNights(place: Place, origin: Origin): number {
  const km = distanceKm(origin, place);
  if (place.country === 'UZ') return km < 60 ? 1 : 2;
  if (km < 2500) return 3;
  if (km < 6000) return 5;
  return 7;
}

export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);
export const defaultDepart = (today = new Date()) => addDays(today, 30);

/** Yerdan (poyezd/avtomobil) borish mumkinmi */
function isGround(place: Place, km: number): boolean {
  const m = travel.costModel;
  if (place.country === 'UZ') return km <= m.groundMaxKm;
  return m.groundAbroad.countries.includes(place.country) && km <= m.groundAbroad.maxKm;
}

export function leadFactor(depart: Date, today: Date): number {
  const days = Math.max(0, (depart.getTime() - today.getTime()) / DAY);
  return travel.costModel.leadTime.find((l) => days < l.days)?.k ?? 1;
}

/**
 * Taxminiy sayohat narxi. Bu hisob-kitob modeli — haqiqiy narxlar aviakompaniya va bron vaqtiga qarab
 * farq qiladi. Barcha koeffitsientlar src/data/travel.json ichida (docs/ROADMAP.md, 1-modul).
 */
export function estimateTrip({ place, origin, nights, travelers, style, depart, today = new Date() }: TripInput): TripEstimate {
  const m = travel.costModel;
  const km = distanceKm(origin, place);
  const country = countryTravel(place.country);
  const level = String(country?.costLevel ?? 3);
  const ground = isGround(place, km);
  const dep = depart ?? defaultDepart(today);
  const seasonK = m.seasonality[dep.getMonth()] ?? 1;
  const leadK = ground ? 1 : leadFactor(dep, today);
  const days = nights + 1;
  const abroad = place.country !== 'UZ';

  // 1. Yo'l (bir kishi, borib-kelish)
  let transportPerPerson: Range;
  let fareFromTable = false;
  let feeder = false;
  if (ground) {
    const g = m.ground;
    const base = g.base + g.perKm * km;
    transportPerPerson = r(base * g.low, base * g.high);
  } else {
    const fare = m.fares[place.airport];
    let base: Range;
    if (fare) {
      fareFromTable = true;
      base = { min: fare[0], max: fare[1] };
      feeder = origin.airport !== 'TAS' && !(origin.direct ?? []).includes(place.airport);
      if (feeder) base = add(base, { min: m.feeder.min, max: m.feeder.max });
    } else {
      const f = m.flight;
      const b = f.base + f.perKm * km;
      base = { min: b * f.low, max: b * f.high };
    }
    transportPerPerson = mul(base, seasonK * leadK);
  }
  const transport = mul(transportPerPerson, travelers);

  // 2. Mehmonxona: 2 kishiga 1 xona
  const rooms = Math.max(1, Math.ceil(travelers / 2));
  const hotelPerNight = country?.hotel[style] ?? 100;
  const hotelBase = rooms * nights * hotelPerNight * seasonK;
  const hotel = r(hotelBase * 0.85, hotelBase * 1.2);

  // 3. Ovqat + mahalliy transport
  const dailyPerPerson = (country?.food[style] ?? 40) + (country?.local ?? 10);
  const foodBase = travelers * days * dailyPerPerson;
  const food = r(foodBase * 0.85, foodBase * 1.15);

  // 4. Aeroport transferi (4 kishiga 1 mashina, borib-kelish)
  const cars = Math.max(1, Math.ceil(travelers / 4));
  const styleK = style === 'budget' ? 0.6 : style === 'comfort' ? 1.4 : 1;
  const transferCost = ground ? 0 : cars * 2 * (m.transferByLevel[level] ?? 30) * styleK;
  const transfer = r(transferCost * 0.8, transferCost * 1.2);

  // 5. Kirish chiptalari (taxminan)
  const entryPer = m.entryByLevel[place.category]?.[Number(level) - 1] ?? 10;
  const entry = r(entryPer * travelers * 0.8, entryPer * travelers * 1.5);

  // 6. Viza
  const visaStatus = country?.visa ?? 'check';
  const visaNeeded = visaStatus === 'evisa' || visaStatus === 'required';
  const visa = visaNeeded && country?.visaFee ? fixed(country.visaFee * travelers) : ZERO;
  const visaUnknown = visaStatus === 'check' || (visaNeeded && !country?.visaFee);

  // 7. Sug'urta (xorij uchun)
  const insurance = abroad ? fixed(m.insurancePerDay[style] * days * travelers) : ZERO;

  const subtotal = add(transport, hotel, food, transfer, entry, visa, insurance);
  const contingency = mul(subtotal, m.contingency);
  const total = add(subtotal, contingency);
  const perPerson = mul(total, 1 / travelers);

  const travelHours = ground ? km / 70 : km / 780 + (km > 4000 || feeder ? 3 : 0.6);

  return {
    mode: ground ? 'ground' : 'flight',
    km,
    transportPerPerson,
    fareFromTable,
    feeder,
    rooms,
    days,
    dailyPerPerson,
    hotelPerNight,
    seasonK,
    leadK,
    visaUnknown,
    costs: { transport, hotel, food, transfer, entry, visa, insurance, contingency },
    total,
    perPerson,
    travelHours,
    country,
  };
}

// ---------- Valyuta ----------

let usdToUzs: number | null = travel.usdToUzs;
/** CBU'dan olingan jonli kursni o'rnatish (src/services/currency.ts) */
export const setUsdRate = (rate: number) => {
  if (rate > 0) usdToUzs = rate;
};
export const getUsdRate = () => usdToUzs;

const localeOf = (lang: Lang) => (lang === 'uz' ? 'uz-UZ' : lang === 'ru' ? 'ru-RU' : 'en-US');
const SOM = 'so‘m';

export function formatUzs(usd: number, lang: Lang): string | null {
  if (!usdToUzs) return null;
  const n = Math.round((usd * usdToUzs) / 10000) * 10000;
  return `${new Intl.NumberFormat(localeOf(lang), { maximumFractionDigits: 0 }).format(n)} ${SOM}`;
}

export function formatUsd(usd: number, lang: Lang): string {
  return new Intl.NumberFormat(localeOf(lang), { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(usd);
}

export function formatMoney(usd: number, lang: Lang): string {
  const s = formatUsd(usd, lang);
  const uzs = formatUzs(usd, lang);
  return uzs ? `${s} (≈ ${uzs})` : s;
}

export const formatRange = (x: Range, lang: Lang) =>
  x.min === x.max ? formatMoney(x.min, lang) : `${formatMoney(x.min, lang)} – ${formatMoney(x.max, lang)}`;

/** Faqat USD: "$420 – $610" */
export const formatRangeUsd = (x: Range, lang: Lang) =>
  x.min === x.max ? formatUsd(x.min, lang) : `${formatUsd(x.min, lang)} – ${formatUsd(x.max, lang)}`;

/** Faqat so'm: "5 040 000 – 7 330 000 so'm" */
export function formatRangeUzs(x: Range, lang: Lang): string | null {
  const a = formatUzs(x.min, lang);
  const b = formatUzs(x.max, lang);
  if (!a || !b) return null;
  return x.min === x.max ? a : `${a.replace(` ${SOM}`, '')} – ${b}`;
}

export function partnersFor(countryCode: string): Partner[] {
  return partners
    .filter((p) => p.countries.includes('*') || p.countries.includes(countryCode))
    .sort((a, b) => Number(b.verified) - Number(a.verified));
}

// ---------- Tashqi havolalar (narxlarni haqiqiy saytlarda tekshirish uchun) ----------

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

export function flightsUrl(from: string, to: string, depart: Date, nights: number, travelers: number): string {
  const q = `Flights from ${from} to ${to} on ${isoDate(depart)} returning ${isoDate(addDays(depart, nights))} for ${travelers} adults`;
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}`;
}

export function hotelsUrl(city: string, checkin: Date, nights: number, travelers: number): string {
  const p = new URLSearchParams({
    ss: city,
    checkin: isoDate(checkin),
    checkout: isoDate(addDays(checkin, nights)),
    group_adults: String(travelers),
    no_rooms: String(Math.max(1, Math.ceil(travelers / 2))),
  });
  return `https://www.booking.com/searchresults.html?${p}`;
}

export const TRAIN_URL = 'https://eticket.railway.uz/';
