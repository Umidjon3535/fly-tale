import { useMemo } from 'react';
import type { Journey, Place } from '../data/types';
import { useI18n } from '../i18n/I18nContext';
import { CATEGORY_COLOR } from '../lib/categories';
import { distanceKm } from '../lib/geo';
import { Icon } from '../lib/icons';
import { ERAS, formatYear, formatYears, inYears, posToYear, SLIDER_MAX, YEAR_MAX, YEAR_MIN, yearToPos } from '../lib/timeline';

interface Props {
  places: Place[];
  journeys: Journey[];
  years: [number, number] | null;
  onYears: (y: [number, number] | null) => void;
  activeJourney: string | null;
  onShowJourney: (id: string | null) => void;
  onFlyJourney: (j: Journey) => void;
  onAddJourneyToRoute: (j: Journey) => void;
}

export function HistoryPanel({ places, journeys, years, onYears, activeJourney, onShowJourney, onFlyJourney, onAddJourneyToRoute }: Props) {
  const { t, tr, lang } = useI18n();
  const range: [number, number] = years ?? [YEAR_MIN, YEAR_MAX];
  const [fromPos, toPos] = [yearToPos(range[0]), yearToPos(range[1])];
  const count = useMemo(() => (years ? places.filter((p) => inYears(p, years)).length : null), [places, years]);
  const byId = useMemo(() => new Map(places.map((p) => [p.id, p])), [places]);

  // Har bir joy vaqt chizig'ida kichik belgi bo'lib ko'rinadi
  const ticks = useMemo(
    () => places.filter((p) => p.years).map((p) => ({ id: p.id, pos: yearToPos(p.years![0]), color: CATEGORY_COLOR[p.category] })),
    [places],
  );

  const setFrom = (pos: number) => onYears([posToYear(Math.min(pos, toPos - 10)), range[1]]);
  const setTo = (pos: number) => onYears([range[0], posToYear(Math.max(pos, fromPos + 10))]);
  const activeEra = years ? ERAS.find((e) => e.range[0] === years[0] && e.range[1] === years[1])?.id : undefined;

  return (
    <div className="space-y-5">
      {/* 1. Vaqt chizig'i */}
      <section>
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h3 className="font-display text-base text-gold-light">{t.timelineTitle}</h3>
          {count !== null && <span className="text-xs font-semibold text-turquoise">{t.timelineCount.replace('{n}', String(count))}</span>}
        </div>
        <p className="mb-3 text-xs leading-relaxed text-white/60">{t.timelineHint}</p>

        <div className="mb-3 flex flex-wrap gap-1.5">
          {ERAS.map((e) => (
            <button
              key={e.id}
              type="button"
              aria-pressed={activeEra === e.id}
              onClick={() => onYears(activeEra === e.id ? null : e.range)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${activeEra === e.id ? 'border-turquoise bg-turquoise/20 text-white' : 'border-white/15 text-white/75 hover:border-white/35 hover:text-white'}`}
            >
              {tr(e.name)}
            </button>
          ))}
        </div>

        <div className="rounded-2xl bg-white/[0.05] px-3 pb-3 pt-4">
          <p className="mb-3 text-center font-display text-sm tabular-nums text-white" aria-live="polite">
            {formatYears(range, lang)}
          </p>
          <div className="relative h-8">
            <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/10" />
            <div
              className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-gradient-to-r from-gold to-turquoise"
              style={{ left: `${(fromPos / SLIDER_MAX) * 100}%`, right: `${100 - (toPos / SLIDER_MAX) * 100}%` }}
            />
            {ticks.map((k) => (
              <span
                key={k.id}
                aria-hidden="true"
                className="absolute top-0 h-2 w-[2px] -translate-x-1/2 rounded-full opacity-70"
                style={{ left: `${(k.pos / SLIDER_MAX) * 100}%`, background: k.color }}
              />
            ))}
            <input
              type="range"
              className="range-dual"
              min={0}
              max={SLIDER_MAX}
              value={fromPos}
              aria-label={t.timelineFrom}
              aria-valuetext={formatYear(range[0], lang)}
              onChange={(e) => setFrom(Number(e.target.value))}
            />
            <input
              type="range"
              className="range-dual"
              min={0}
              max={SLIDER_MAX}
              value={toPos}
              aria-label={t.timelineTo}
              aria-valuetext={formatYear(range[1], lang)}
              onChange={(e) => setTo(Number(e.target.value))}
            />
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-white/45">
            <span>{formatYear(YEAR_MIN, lang)}</span>
            <span>0</span>
            <span>1000</span>
            <span>1600</span>
            <span>{formatYear(YEAR_MAX, lang)}</span>
          </div>
        </div>
        {years && (
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="text-[11px] text-white/50">{t.timelineNature}</p>
            <button type="button" onClick={() => onYears(null)} className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-turquoise hover:bg-white/10">
              {t.timelineClear}
            </button>
          </div>
        )}
      </section>

      {/* 2. Tarixiy marshrutlar */}
      <section>
        <h3 className="font-display mb-2 text-base text-gold-light">{t.journeysTitle}</h3>
        <ul className="space-y-2">
          {journeys.map((j) => {
            const stops = j.stops.map((id) => byId.get(id)).filter((p): p is Place => !!p);
            const km = stops.reduce((sum, p, i) => (i ? sum + distanceKm(stops[i - 1], p) : 0), 0);
            const open = activeJourney === j.id;
            return (
              <li key={j.id} className={`overflow-hidden rounded-2xl border transition ${open ? 'bg-white/[0.07]' : 'border-transparent bg-white/[0.04]'}`} style={open ? { borderColor: j.color + '88' } : undefined}>
                <button type="button" onClick={() => onShowJourney(open ? null : j.id)} aria-expanded={open} className="flex w-full items-start gap-3 p-3 text-left">
                  <span className="mt-1 h-3 w-3 shrink-0 rounded-full" style={{ background: j.color, boxShadow: `0 0 10px ${j.color}` }} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-white">{tr(j.name)}</span>
                    <span className="block text-xs text-white/55">
                      {tr(j.era)} · {t.journeyStops.replace('{n}', String(stops.length)).replace('{km}', Math.round(km).toLocaleString(lang))}
                    </span>
                  </span>
                  <Icon name={open ? 'chevronUp' : 'chevronDown'} size={16} className="mt-1 shrink-0 text-white/50" />
                </button>
                {open && (
                  <div className="space-y-3 px-3 pb-3">
                    <p className="text-xs leading-relaxed text-white/75">{tr(j.description)}</p>
                    <ol className="flex flex-wrap items-center gap-x-1 gap-y-1 text-[11px] text-white/70">
                      {stops.map((p, i) => (
                        <li key={p.id} className="flex items-center gap-1">
                          {i > 0 && <span className="text-white/30" aria-hidden="true">→</span>}
                          <span>{tr(p.city).split(/[(/]/)[0].trim()}</span>
                        </li>
                      ))}
                    </ol>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => onFlyJourney(j)} className="btn-primary flex-1">
                        <Icon name="plane" size={16} /> {t.journeyFly}
                      </button>
                      <button type="button" onClick={() => onAddJourneyToRoute(j)} className="action-btn">
                        <Icon name="route" size={16} /> {t.journeyToRoute}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
