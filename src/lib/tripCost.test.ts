import { describe, expect, it } from 'vitest';
import placesRaw from '../data/places.json';
import type { Place } from '../data/types';
import { findTrips } from './budget';
import { estimateTrip, formatRangeUzs, setUsdRate, travel } from './tripCost';

const places = placesRaw as unknown as Place[];
const byAirport = (a: string) => places.find((p) => p.airport === a)!;
const tas = travel.origins.find((o) => o.airport === 'TAS')!;
const skd = travel.origins.find((o) => o.airport === 'SKD')!;
const today = new Date(2026, 10, 28);
const october = new Date(2027, 9, 15); // mavsum koeffitsienti 1.0, 60+ kun oldin

describe('estimateTrip', () => {
  it('Istanbul: aviachipta yo‘nalishlar jadvalidan olinadi', () => {
    const e = estimateTrip({ place: byAirport('IST'), origin: tas, nights: 3, travelers: 1, style: 'standard', depart: october, today });
    expect(e.mode).toBe('flight');
    expect(e.fareFromTable).toBe(true);
    expect(e.feeder).toBe(false);
    // jadval [250, 450] × erta bron 0.95
    expect(e.transportPerPerson.min).toBeGreaterThanOrEqual(230);
    expect(e.transportPerPerson.max).toBeLessThanOrEqual(440);
    expect(e.total.min).toBeLessThan(e.total.max);
  });

  it('2 kishiga 1 xona, 3 kishiga 2 xona', () => {
    const p = byAirport('IST');
    expect(estimateTrip({ place: p, origin: tas, nights: 3, travelers: 2, style: 'standard', today }).rooms).toBe(1);
    expect(estimateTrip({ place: p, origin: tas, nights: 3, travelers: 3, style: 'standard', today }).rooms).toBe(2);
  });

  it('O‘zbekiston ichida — poyezd, viza va sug‘urtasiz', () => {
    const e = estimateTrip({ place: places.find((p) => p.country === 'UZ' && p.airport === 'SKD')!, origin: tas, nights: 2, travelers: 2, style: 'budget', today });
    expect(e.mode).toBe('ground');
    expect(e.costs.visa.max).toBe(0);
    expect(e.costs.insurance.max).toBe(0);
    expect(e.costs.transfer.max).toBe(0);
  });

  it('Shengen: viza to‘lovi har bir kishiga qo‘shiladi', () => {
    const e = estimateTrip({ place: byAirport('CDG'), origin: tas, nights: 5, travelers: 2, style: 'standard', today });
    expect(e.costs.visa.min).toBe(190);
    expect(e.visaUnknown).toBe(false);
  });

  it('Samarqanddan to‘g‘ridan-to‘g‘ri reys bo‘lmasa — ichki reys qo‘shiladi', () => {
    expect(estimateTrip({ place: byAirport('IST'), origin: skd, nights: 3, travelers: 1, style: 'standard', today }).feeder).toBe(false);
    expect(estimateTrip({ place: byAirport('CDG'), origin: skd, nights: 3, travelers: 1, style: 'standard', today }).feeder).toBe(true);
  });

  it('yoz yuqori mavsumi va kech bron narxni oshiradi', () => {
    const base = { place: byAirport('IST'), origin: tas, nights: 3, travelers: 1, style: 'standard' as const, today };
    const oct = estimateTrip({ ...base, depart: october });
    const july = estimateTrip({ ...base, depart: new Date(2027, 6, 15) });
    const lastMinute = estimateTrip({ ...base, depart: new Date(2026, 10, 30) });
    expect(july.total.max).toBeGreaterThan(oct.total.max);
    expect(lastMinute.costs.transport.max).toBeGreaterThan(oct.costs.transport.max);
  });

  it('uslub oshgan sari narx oshadi', () => {
    const base = { place: byAirport('DXB'), origin: tas, nights: 4, travelers: 2, today };
    const b = estimateTrip({ ...base, style: 'budget' }).total.max;
    const s = estimateTrip({ ...base, style: 'standard' }).total.max;
    const c = estimateTrip({ ...base, style: 'comfort' }).total.max;
    expect(b).toBeLessThan(s);
    expect(s).toBeLessThan(c);
  });
});

describe('findTrips (byudjet bo‘yicha qidiruv)', () => {
  const q = { origin: tas, travelers: 1, nights: 'auto' as const, style: 'auto' as const, depart: october, visa: 'any' as const, today };

  it('har bir natija byudjetga sig‘adi va "fits" lar oldinda', () => {
    const r = findTrips(places, { ...q, budgetUsd: 800 });
    expect(r.fitsCount).toBeGreaterThan(0);
    for (const m of r.matches.filter((x) => x.fit === 'fits')) expect(m.estimate.total.max).toBeLessThanOrEqual(800);
    const firstTight = r.matches.findIndex((m) => m.fit === 'tight');
    if (firstTight >= 0) expect(r.matches.slice(firstTight).every((m) => m.fit === 'tight')).toBe(true);
  });

  it('byudjet oshsa, mos joylar soni kamaymaydi', () => {
    const a = findTrips(places, { ...q, budgetUsd: 500 }).fitsCount;
    const b = findTrips(places, { ...q, budgetUsd: 3000 }).fitsCount;
    expect(b).toBeGreaterThanOrEqual(a);
  });

  it('juda kichik byudjet — hech narsa, lekin eng arzon variant ko‘rsatiladi', () => {
    const r = findTrips(places, { ...q, budgetUsd: 10 });
    expect(r.matches).toHaveLength(0);
    expect(r.cheapest).not.toBeNull();
  });

  it('"faqat vizasiz" filtri Shengen va AQShni chiqarib tashlaydi', () => {
    const r = findTrips(places, { ...q, budgetUsd: 20000, visa: 'easy' });
    expect(r.matches.some((m) => ['FR', 'US', 'GB'].includes(m.place.country))).toBe(false);
  });
});

describe('so‘mda ko‘rsatish', () => {
  it('kurs bo‘yicha 10 000 gacha yaxlitlanadi', () => {
    setUsdRate(12000);
    expect(formatRangeUzs({ min: 100, max: 100 }, 'en')).toBe('1,200,000 so‘m');
  });
});
