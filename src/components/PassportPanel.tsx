import { useMemo } from 'react';
import { countryFlag } from '../data/countries';
import type { Journey, Place } from '../data/types';
import { useI18n } from '../i18n/I18nContext';
import { CATEGORY_COLOR } from '../lib/categories';
import type { LatLng } from '../lib/geo';
import { Icon } from '../lib/icons';
import { badges, passportStats } from '../lib/passport';

interface Props {
  places: Place[];
  journeys: Journey[];
  visited: string[];
  home: LatLng;
  quizBest: number;
  onPlay: () => void;
  onSelect: (p: Place) => void;
  onClear: () => void;
}

export function PassportPanel({ places, journeys, visited, home, quizBest, onPlay, onSelect, onClear }: Props) {
  const { t, tr, lang } = useI18n();
  const stats = useMemo(() => passportStats(places, visited, home), [places, visited, home]);
  const list = useMemo(() => badges(places, stats, journeys, quizBest), [places, stats, journeys, quizBest]);
  const earned = list.filter((b) => b.progress >= 1).length;

  return (
    <div className="space-y-5">
      {/* Viktorina */}
      <button
        type="button"
        onClick={onPlay}
        className="flex w-full items-center gap-3 rounded-2xl border border-gold/40 bg-gradient-to-r from-gold/20 to-lojuvard/30 p-3 text-left transition hover:border-gold/70"
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gold text-xl" aria-hidden="true">🧠</span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-white">{t.quizPlay}</span>
          <span className="block text-xs text-white/65">{t.quizBest.replace('{n}', String(quizBest))}</span>
        </span>
        <Icon name="chevronRight" className="shrink-0 text-gold-light" />
      </button>

      {/* Statistika */}
      <section>
        <h3 className="font-display mb-2 text-base text-gold-light">{t.passportTitle}</h3>
        <dl className="grid grid-cols-2 gap-2">
          <Stat label={t.statPlaces} value={`${stats.visited.length} / ${places.length}`} />
          <Stat label={t.statCountries} value={String(stats.countries.length)} />
          <Stat label={t.statContinents} value={`${stats.continents.length} / 6`} />
          <Stat label="UNESCO" value={String(stats.unesco)} />
          <Stat label={t.statKm} value={`${Math.round(stats.km).toLocaleString(lang)} ${t.km}`} wide />
          {stats.farthest && <Stat label={t.statFarthest} value={`${tr(stats.farthest.place.name)} · ${Math.round(stats.farthest.km).toLocaleString(lang)} ${t.km}`} wide />}
        </dl>
      </section>

      {/* Muhrlar */}
      <section>
        <h3 className="font-display mb-2 text-base text-gold-light">{t.stampsTitle}</h3>
        {stats.visited.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-white/20 p-3 text-sm text-white/70">{t.passportEmpty}</p>
        ) : (
          <ul className="grid grid-cols-3 gap-2">
            {stats.visited.map((p, i) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => onSelect(p)}
                  title={tr(p.name)}
                  className="stamp flex aspect-square w-full flex-col items-center justify-center rounded-full p-1.5 text-center transition hover:scale-105"
                  style={{ '--c': CATEGORY_COLOR[p.category], rotate: `${((i * 37) % 17) - 8}deg` } as React.CSSProperties}
                >
                  <span className="text-lg leading-none" aria-hidden="true">{countryFlag(p.country)}</span>
                  <span className="mt-0.5 line-clamp-2 text-[9.5px] font-bold uppercase leading-tight tracking-wide">{tr(p.name)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Nishonlar */}
      <section>
        <div className="mb-2 flex items-baseline justify-between">
          <h3 className="font-display text-base text-gold-light">{t.badgesTitle}</h3>
          <span className="text-xs text-white/55">{earned} / {list.length}</span>
        </div>
        <ul className="space-y-1.5">
          {list.map((b) => {
            const done = b.progress >= 1;
            return (
              <li key={b.id} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${done ? 'bg-gold/15' : 'bg-white/[0.04]'}`}>
                <span className={`text-xl ${done ? '' : 'opacity-40 grayscale'}`} aria-hidden="true">{b.icon}</span>
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-sm font-semibold ${done ? 'text-gold-light' : 'text-white/85'}`}>{tr(b.name)}</p>
                  <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-gradient-to-r from-gold to-turquoise" style={{ width: `${b.progress * 100}%` }} />
                  </div>
                </div>
                <span className="shrink-0 text-[11px] tabular-nums text-white/55">{done ? '✓' : b.label}</span>
              </li>
            );
          })}
        </ul>
      </section>

      {visited.length > 0 && (
        <button
          type="button"
          onClick={() => window.confirm(t.passportClearConfirm) && onClear()}
          className="w-full rounded-lg px-3 py-2 text-xs font-semibold text-white/50 hover:bg-white/10 hover:text-white"
        >
          {t.passportClear}
        </button>
      )}
    </div>
  );
}

function Stat({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={`rounded-xl bg-white/[0.05] px-3 py-2 ${wide ? 'col-span-2' : ''}`}>
      <dt className="text-[11px] text-white/55">{label}</dt>
      <dd className="truncate font-semibold tabular-nums text-white">{value}</dd>
    </div>
  );
}
