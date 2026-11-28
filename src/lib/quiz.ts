import { COUNTRY_CONTINENT } from '../data/countries';
import type { Place } from '../data/types';

export const QUIZ_ROUNDS = 10;

export interface QuizQuestion {
  answer: Place;
  /** 4 ta variant (biri — to'g'ri javob), aralashtirilgan */
  options: Place[];
}

type Rng = () => number;

function shuffle<T>(arr: T[], rng: Rng): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Viktorina savollari: har bir raundda boshqa joy. Noto'g'ri variantlarning ikkitasi
 * iloji bo'lsa shu qit'adan olinadi — shunda savol juda oson bo'lmaydi.
 */
export function makeQuiz(places: Place[], rng: Rng = Math.random, rounds = QUIZ_ROUNDS): QuizQuestion[] {
  const answers = shuffle(places, rng).slice(0, Math.min(rounds, places.length));
  return answers.map((answer) => {
    const others = shuffle(places.filter((p) => p.id !== answer.id), rng);
    const cont = COUNTRY_CONTINENT[answer.country];
    const near = others.filter((p) => COUNTRY_CONTINENT[p.country] === cont).slice(0, 2);
    const far = others.filter((p) => !near.includes(p)).slice(0, 3 - near.length);
    return { answer, options: shuffle([answer, ...near, ...far], rng) };
  });
}

/** Test va qayta o'ynash uchun takrorlanadigan tasodifiy sonlar */
export function seededRng(seed: number): Rng {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}
