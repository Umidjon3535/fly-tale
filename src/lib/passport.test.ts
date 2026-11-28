import { describe, expect, it } from 'vitest';
import journeysRaw from '../data/journeys.json';
import placesRaw from '../data/places.json';
import type { Journey, Place } from '../data/types';
import { badges, passportStats } from './passport';
import { makeQuiz, seededRng } from './quiz';
import { weatherKind } from '../services/weather';

const places = placesRaw as unknown as Place[];
const journeys = journeysRaw as Journey[];
const home = { lat: 41.31, lng: 69.28 }; // Toshkent

describe('makeQuiz', () => {
  const quiz = makeQuiz(places, seededRng(42));

  it('10 ta savol, javoblar takrorlanmaydi', () => {
    expect(quiz).toHaveLength(10);
    expect(new Set(quiz.map((q) => q.answer.id)).size).toBe(10);
  });

  it('har savolda 4 ta turli variant, biri — to‘g‘ri javob', () => {
    for (const q of quiz) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options.map((o) => o.id)).size).toBe(4);
      expect(q.options.some((o) => o.id === q.answer.id)).toBe(true);
    }
  });

  it('bir xil urug‘ — bir xil viktorina', () => {
    const again = makeQuiz(places, seededRng(42));
    expect(again.map((q) => q.answer.id)).toEqual(quiz.map((q) => q.answer.id));
  });
});

describe('passportStats va nishonlar', () => {
  it('bo‘sh pasport', () => {
    const s = passportStats(places, [], home);
    expect(s.visited).toHaveLength(0);
    expect(s.farthest).toBeNull();
    expect(badges(places, s, journeys, 0).every((b) => b.progress < 1)).toBe(true);
  });

  it('mamlakat, qit’a va UNESCO hisoblanadi', () => {
    const s = passportStats(places, ['registan', 'gur-emir', 'colosseum', 'statue-of-liberty', 'nonexistent'], home);
    expect(s.visited).toHaveLength(4);
    expect(s.countries.sort()).toEqual(['IT', 'US', 'UZ']);
    expect(s.continents.sort()).toEqual(['asia', 'europe', 'north-america']);
    expect(s.farthest?.place.id).toBe('statue-of-liberty');
  });

  it('marshrut nishoni barcha bekatlar ko‘rilganda to‘ladi', () => {
    const temur = journeys.find((j) => j.id === 'amir-temur')!;
    const s = passportStats(places, temur.stops, home);
    const b = badges(places, s, journeys, 0).find((x) => x.id === 'j-amir-temur')!;
    expect(b.progress).toBe(1);
  });
});

describe('weatherKind', () => {
  it('WMO kodlari', () => {
    expect(weatherKind(0)).toBe('clear');
    expect(weatherKind(3)).toBe('cloudy');
    expect(weatherKind(63)).toBe('rain');
    expect(weatherKind(75)).toBe('snow');
    expect(weatherKind(95)).toBe('storm');
  });
});
