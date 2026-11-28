import { describe, expect, it } from 'vitest';
import placesRaw from '../data/places.json';
import type { Place } from '../data/types';
import { applyFilters, EMPTY_FILTERS } from './filters';
import { ERAS, formatYear, inYears, posToYear, SLIDER_MAX, YEAR_MAX, YEAR_MIN, yearToPos } from './timeline';

const places = placesRaw as unknown as Place[];
const get = (id: string) => places.find((p) => p.id === id)!;

describe('slayder shkalasi', () => {
  it('chetlari mos keladi', () => {
    expect(yearToPos(YEAR_MIN)).toBe(0);
    expect(yearToPos(YEAR_MAX)).toBe(SLIDER_MAX);
    expect(posToYear(0)).toBe(YEAR_MIN);
  });

  it('yil → pozitsiya → yil taxminan o‘zini qaytaradi', () => {
    for (const y of [-2500, -300, 0, 892, 1404, 1807, 1966, 2010]) {
      expect(Math.abs(posToYear(yearToPos(y)) - y)).toBeLessThanOrEqual(60);
    }
  });

  it('monoton o‘sadi', () => {
    let prev = -Infinity;
    for (let pos = 0; pos <= SLIDER_MAX; pos += 25) {
      const y = posToYear(pos);
      expect(y).toBeGreaterThanOrEqual(prev);
      prev = y;
    }
  });
});

describe('davr bo‘yicha filtr', () => {
  it('Temuriylar davri — Go‘ri Amir bor, Kolizey yo‘q', () => {
    const timurid = ERAS.find((e) => e.id === 'timurid')!.range;
    expect(inYears(get('gur-emir'), timurid)).toBe(true);
    expect(inYears(get('colosseum'), timurid)).toBe(false);
  });

  it('oraliq kesishsa ham kiradi (Buyuk Xitoy devori mil. avv. 700 – 1644)', () => {
    expect(inYears(get('great-wall'), [1000, 1100])).toBe(true);
  });

  it('"hozirgacha" (null) joylar bugungi kunga cho‘ziladi', () => {
    expect(inYears(get('louvre'), [2000, 2020])).toBe(true);
  });

  it('tabiat obyektlari davr filtrida ko‘rinmaydi', () => {
    expect(inYears(get('grand-canyon'), [YEAR_MIN, YEAR_MAX])).toBe(false);
  });

  it('applyFilters davrni hisobga oladi', () => {
    const r = applyFilters(places, { ...EMPTY_FILTERS, years: [-3000, -1] }, []);
    expect(r.length).toBeGreaterThan(3);
    expect(r.every((p) => p.years && p.years[0] < 0)).toBe(true);
  });
});

describe('yilni yozish', () => {
  it('miloddan avvalgi yillar', () => {
    expect(formatYear(-500, 'uz')).toBe('mil. avv. 500');
    expect(formatYear(-500, 'en')).toBe('500 BC');
    expect(formatYear(1404, 'ru')).toBe('1404');
  });
});
