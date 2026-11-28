import { useMemo, useState } from 'react';
import { countryFlag, countryName } from '../data/countries';
import { TRAVEL_STYLES, type Place, type TravelStyle } from '../data/types';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { useI18n } from '../i18n/I18nContext';
import { findTrips, type BudgetMatch, type NightsPref, type StylePref, type VisaFilter } from '../lib/budget';
import { distanceKm, type LatLng } from '../lib/geo';
import { Icon } from '../lib/icons';
import { formatRangeUsd, formatRangeUzs, formatUsd, formatUzs, getUsdRate, travel } from '../lib/tripCost';

export interface TripPreset {
  nights: number;
  date: string;
}

interface Props {
  places: Place[];
  home: LatLng;
  /** Joy tanlandi: samolyot uchadi va "Sayohat va narx" bo'limi ochiladi */
  onPick: (place: Place, preset: TripPreset) => void;
  /** Globusda faqat shu joylarni ko'rsatish */
  onShowOnGlobe: (ids: string[]) => void;
}

interface BudgetPrefs {
  amount: number;
  currency: 'UZS' | 'USD';
  origin: string;
  travelers: number;
  nights: NightsPref;
  style: StylePref;
  /** 0–11, jo'nash oyi */
  month: number;
  visa: VisaFilter;
}

const PAGE = 12;
const NIGHT_OPTIONS: NightsPref[] = ['auto', 2, 3, 5, 7, 10, 14];
const toInputDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Tanlangan oyning eng yaqin 15-sanasi (kamida 7 kundan keyin) */
export function departForMonth(month: number, today = new Date()): Date {
  const minDate = new Date(today.getTime() + 7 * 86400000);
  let d = new Date(today.getFullYear(), month, 15);
  if (d < minDate) d = new Date(today.getFullYear() + 1, month, 15);
  return d;
}

const parseAmount = (s: string) => Number(s.replace(/[^\d]/g, '')) || 0;
const groupDigits = (n: number) => (n ? n.toLocaleString('ru-RU').replace(/,/g, ' ') : '');

export function BudgetFinder({ places, home, onPick, onShowOnGlobe }: Props) {
  const { t, tr, lang } = useI18n();
  const nearestOrigin = useMemo(
    () => [...travel.origins].sort((a, b) => distanceKm(home, a) - distanceKm(home, b))[0]?.airport ?? 'TAS',
    [home],
  );
  const [prefs, setPrefs] = useLocalStorage<BudgetPrefs>('tg:budget', {
    amount: 10_000_000,
    currency: 'UZS',
    origin: nearestOrigin,
    travelers: 1,
    nights: 'auto',
    style: 'auto',
    month: new Date(Date.now() + 30 * 86400000).getMonth(),
    visa: 'any',
  });
  const [, setTripPrefs] = useLocalStorage<{ origin: string; travelers: number; style: TravelStyle } | null>('tg:trip', null);
  const [shown, setShown] = useState(PAGE);
  const set = (patch: Partial<BudgetPrefs>) => {
    setPrefs({ ...prefs, ...patch });
    setShown(PAGE);
  };

  const rate = getUsdRate();
  const origin = travel.origins.find((o) => o.airport === prefs.origin) ?? travel.origins[0];
  const budgetUsd = prefs.currency === 'USD' ? prefs.amount : rate ? prefs.amount / rate : 0;
  const depart = useMemo(() => departForMonth(prefs.month), [prefs.month]);

  const result = useMemo(
    () =>
      budgetUsd > 0
        ? findTrips(places, { budgetUsd, origin, travelers: prefs.travelers, nights: prefs.nights, style: prefs.style, depart, visa: prefs.visa })
        : null,
    [places, budgetUsd, origin, prefs.travelers, prefs.nights, prefs.style, depart, prefs.visa],
  );

  const styleLabel: Record<StylePref, string> = { auto: t.budgetStyleAuto, budget: t.styleBudget, standard: t.styleStandard, comfort: t.styleComfort };
  const monthName = (m: number) => new Intl.DateTimeFormat(lang, { month: 'long' }).format(new Date(2000, m, 1));
  const money = (usd: number) => (prefs.currency === 'UZS' && formatUzs(usd, lang)) || formatUsd(usd, lang);

  const pick = (m: BudgetMatch) => {
    setTripPrefs({ origin: origin.airport, travelers: prefs.travelers, style: m.style });
    onPick(m.place, { nights: m.nights, date: toInputDate(depart) });
  };

  const fieldCls =
    'h-10 w-full rounded-xl border border-white/15 bg-night-800/80 px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-turquoise/70';
  const label = 'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/60';
  const tight = result ? result.matches.length - result.fitsCount : 0;

  return (
    <div className="space-y-4">
      <p className="font-display text-lg leading-snug text-gold-light">{t.budgetTitle}</p>

      {/* Summa */}
      <div>
        <label htmlFor="budget-amount" className={label}>{t.budgetAmount}</label>
        <div className="flex gap-2">
          <input
            id="budget-amount"
            inputMode="numeric"
            autoComplete="off"
            placeholder={t.budgetEnter}
            value={groupDigits(prefs.amount)}
            onChange={(e) => set({ amount: parseAmount(e.target.value) })}
            className={`${fieldCls} h-12 flex-1 font-display text-lg tabular-nums`}
          />
          <div role="radiogroup" aria-label={t.budgetAmount} className="grid grid-cols-2 gap-1 rounded-xl border border-white/15 bg-night-800/60 p-1">
            {(['UZS', 'USD'] as const).map((cur) => (
              <button
                key={cur}
                type="button"
                role="radio"
                aria-checked={prefs.currency === cur}
                disabled={cur === 'UZS' && !rate}
                onClick={() => {
                  if (cur === prefs.currency) return;
                  // Summani yangi valyutaga o'tkazamiz, foydalanuvchi qaytadan yozmasin
                  const amount = rate ? Math.round(cur === 'USD' ? prefs.amount / rate : prefs.amount * rate) : prefs.amount;
                  set({ currency: cur, amount: cur === 'USD' ? Math.round(amount / 10) * 10 : Math.round(amount / 100000) * 100000 });
                }}
                className={`h-10 rounded-lg px-2.5 text-xs font-bold transition ${prefs.currency === cur ? 'bg-lojuvard text-white' : 'text-white/70 hover:text-white'}`}
              >
                {cur === 'UZS' ? 'so‘m' : '$'}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-1.5 text-[11px] text-white/55">
          {prefs.currency === 'UZS' && budgetUsd > 0 ? `≈ ${formatUsd(budgetUsd, lang)} · ` : prefs.currency === 'USD' && formatUzs(budgetUsd, lang) ? `≈ ${formatUzs(budgetUsd, lang)} · ` : ''}
          {t.budgetHint}
        </p>
      </div>

      {/* Parametrlar */}
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className={label}>{t.tripFrom}</span>
          <select value={origin.airport} onChange={(e) => set({ origin: e.target.value })} className={fieldCls}>
            {travel.origins.map((o) => (
              <option key={o.airport} value={o.airport}>{tr(o.name)}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={label}>{t.budgetMonth}</span>
          <select value={prefs.month} onChange={(e) => set({ month: Number(e.target.value) })} className={fieldCls}>
            {Array.from({ length: 12 }, (_, m) => (
              <option key={m} value={m}>{monthName(m)}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={label}>{t.tripTravelers}</span>
          <select value={prefs.travelers} onChange={(e) => set({ travelers: Number(e.target.value) })} className={fieldCls}>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={label}>{t.tripNights}</span>
          <select
            value={String(prefs.nights)}
            onChange={(e) => set({ nights: e.target.value === 'auto' ? 'auto' : Number(e.target.value) })}
            className={fieldCls}
          >
            {NIGHT_OPTIONS.map((n) => (
              <option key={n} value={String(n)}>{n === 'auto' ? t.budgetAuto : `${n} ${t.budgetNightsUnit}`}</option>
            ))}
          </select>
        </label>
        <div className="col-span-2">
          <span className={label}>{t.tripStyle}</span>
          <div role="radiogroup" className="grid grid-cols-4 gap-1 rounded-xl border border-white/15 bg-night-800/60 p-1">
            {(['auto', ...TRAVEL_STYLES] as StylePref[]).map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={prefs.style === s}
                onClick={() => set({ style: s })}
                className={`h-9 rounded-lg text-[11px] font-semibold transition ${prefs.style === s ? 'bg-lojuvard text-white shadow-[0_0_0_1px_rgba(31,181,196,0.6)]' : 'text-white/70 hover:text-white'}`}
              >
                {styleLabel[s]}
              </button>
            ))}
          </div>
        </div>
        <label className="col-span-2 flex cursor-pointer items-center gap-2 text-sm text-white/85">
          <input
            type="checkbox"
            checked={prefs.visa === 'easy'}
            onChange={(e) => set({ visa: e.target.checked ? 'easy' : 'any' })}
            className="h-4 w-4 accent-[#1fb5c4]"
          />
          {t.budgetVisaEasy}
        </label>
      </div>

      {/* Natijalar */}
      {result && (
        <div className="space-y-3" aria-live="polite">
          {result.fitsCount > 0 ? (
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-turquoise/10 px-3 py-2.5">
              <div className="text-sm">
                <p className="font-semibold text-white">{t.budgetSummary.replace('{n}', String(result.fitsCount)).replace('{c}', String(result.countries))}</p>
                {tight > 0 && <p className="text-xs text-white/60">{t.budgetTightSummary.replace('{n}', String(tight))}</p>}
              </div>
              <button type="button" onClick={() => onShowOnGlobe(result.matches.map((m) => m.place.id))} className="action-btn shrink-0">
                <Icon name="globe" size={16} /> {t.budgetShowOnGlobe}
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-white/20 p-3 text-sm text-white/75">
              <p>{t.budgetNone}</p>
              {result.cheapest && (
                <p className="mt-1 text-gold-light">
                  {t.budgetCheapest.replace('{place}', tr(result.cheapest.place.name)).replace('{price}', money(result.cheapest.estimate.total.max))}
                </p>
              )}
            </div>
          )}

          <ul className="space-y-2">
            {result.matches.slice(0, shown).map((m) => (
              <li key={m.place.id}>
                {renderCard(m)}
              </li>
            ))}
          </ul>
          {result.matches.length > shown && (
            <button type="button" onClick={() => setShown(shown + PAGE)} className="action-btn w-full justify-center">
              {t.budgetShowMore} ({result.matches.length - shown})
            </button>
          )}
          <p className="text-[11px] leading-relaxed text-white/50">{t.estimateNote}</p>
        </div>
      )}
    </div>
  );

  function renderCard(m: BudgetMatch) {
    const fits = m.fit === 'fits';
    const sLabel = styleLabel[m.style];
    const price = (prefs.currency === 'UZS' && formatRangeUzs(m.estimate.total, lang)) || formatRangeUsd(m.estimate.total, lang);
    return (
      <button
        type="button"
        onClick={() => pick(m)}
        className="w-full rounded-2xl bg-white/[0.05] p-3 text-left transition hover:bg-white/[0.09] focus:outline-none focus-visible:ring-2 focus-visible:ring-turquoise/70"
      >
        <div className="flex items-start gap-2">
          <span className="text-xl leading-none" aria-hidden="true">{countryFlag(m.place.country)}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-white">{tr(m.place.name)}</p>
            <p className="truncate text-xs text-white/55">
              {tr(m.place.city)}, {countryName(m.place.country, lang)} · {m.nights} {t.budgetNightsUnit} · {sLabel}
            </p>
          </div>
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${fits ? 'bg-[#5fd38d]/20 text-[#5fd38d]' : 'bg-gold/20 text-gold-light'}`}>
            {fits ? t.budgetFits : t.budgetTight}
          </span>
        </div>
        <div className="mt-2 flex items-end justify-between gap-2">
          <p className="font-display text-sm tabular-nums text-gold-light">{price}</p>
          <p className="text-right text-[11px] text-white/55">
            {m.leftover >= 0 ? t.budgetLeft.replace('{x}', money(m.leftover)) : t.budgetShort2.replace('{x}', money(-m.leftover))}
            {m.maxNights > m.nights && (
              <>
                <br />
                {t.budgetMaxNights.replace('{n}', String(m.maxNights))}
              </>
            )}
          </p>
        </div>
      </button>
    );
  }
}
