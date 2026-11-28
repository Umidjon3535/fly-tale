import { describe, expect, it } from 'vitest';
import placesRaw from '../data/places.json';
import type { Place } from '../data/types';
import { emptyPartner, emptyPlace, validatePartner, validatePlace } from './validate';

const places = placesRaw as unknown as Place[];

describe('admin validatsiyasi', () => {
  it('places.json dagi barcha joylar xatosiz o‘tadi (import uchun)', () => {
    for (const p of places) expect(validatePlace(p).errors, p.id).toEqual([]);
  });

  it('bo‘sh forma saqlanmaydi', () => {
    expect(validatePlace(emptyPlace()).errors.length).toBeGreaterThan(5);
    expect(validatePartner(emptyPartner()).errors.length).toBeGreaterThan(2);
  });

  it('noto‘g‘ri ID va koordinata ushlanadi', () => {
    const p = { ...places[0], id: 'Registon Maydoni', lat: 120 };
    const errs = validatePlace(p).errors.join(' ');
    expect(errs).toContain('ID');
    expect(errs).toContain('lat');
  });

  it('to‘g‘ri hamkor', () => {
    expect(validatePartner({ id: 'silk-tour', name: 'Silk Tour', countries: ['TR', '*'], services: ['tour'], telegram: 'silktour_uz', verified: true }).errors).toEqual([]);
  });
});
