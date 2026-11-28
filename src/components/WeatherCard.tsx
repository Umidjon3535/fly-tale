import { useEffect, useState } from 'react';
import type { Place } from '../data/types';
import { useI18n } from '../i18n/I18nContext';
import { fetchWeather, weatherEmoji, weatherKind, type Weather } from '../services/weather';

const LOCALE = { uz: 'uz-UZ', ru: 'ru-RU', en: 'en-GB' } as const;

/** Joydagi hozirgi ob-havo, 3 kunlik prognoz va mahalliy vaqt */
export function WeatherCard({ place }: { place: Place }) {
  const { t, lang } = useI18n();
  const [w, setW] = useState<Weather | null | undefined>(undefined);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let alive = true;
    setW(undefined);
    fetchWeather(place.lat, place.lng).then((r) => alive && setW(r));
    return () => {
      alive = false;
    };
  }, [place.lat, place.lng]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  if (w === null) return null; // tarmoq xatosi — kartochkani ko'rsatmaymiz
  if (w === undefined) return <div className="mt-4 h-[74px] animate-pulse rounded-2xl bg-white/[0.05]" aria-hidden="true" />;

  const kind = weatherKind(w.current.code);
  const time = new Intl.DateTimeFormat(LOCALE[lang], { hour: '2-digit', minute: '2-digit', timeZone: w.timezone }).format(now);
  const day = (iso: string) => new Intl.DateTimeFormat(LOCALE[lang], { weekday: 'short', timeZone: 'UTC' }).format(new Date(iso + 'T12:00:00Z'));
  // Foydalanuvchi bilan vaqt farqi (soat)
  const offsetOf = (tz: string) => {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(now);
    const m = parts.find((p) => p.type === 'timeZoneName')?.value.match(/GMT([+-]\d+)(?::(\d+))?/);
    return m ? Number(m[1]) + Math.sign(Number(m[1])) * (Number(m[2] ?? 0) / 60) : 0;
  };
  const diff = offsetOf(w.timezone) - -now.getTimezoneOffset() / 60;
  const diffText = diff === 0 ? t.sameTime : `${diff > 0 ? '+' : '−'}${Math.abs(diff)} ${t.hoursShort}`;

  return (
    <section className="mt-4 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 rounded-2xl bg-white/[0.05] p-3" aria-label={t.weatherTitle}>
      <div className="flex items-center gap-2">
        <span className="text-3xl leading-none" aria-hidden="true">{weatherEmoji(kind, w.current.isDay)}</span>
        <div>
          <p className="font-display text-xl tabular-nums text-white">{Math.round(w.current.temp)}°</p>
          <p className="text-[11px] text-white/60">{t.wx[kind]}</p>
        </div>
      </div>
      <div className="flex justify-end gap-3 text-center">
        {w.daily.map((d) => (
          <div key={d.date} className="text-[11px] text-white/70">
            <p className="capitalize">{day(d.date)}</p>
            <p className="text-base leading-tight" aria-hidden="true">{weatherEmoji(weatherKind(d.code))}</p>
            <p className="tabular-nums">
              <span className="text-white">{Math.round(d.max)}°</span> <span className="text-white/45">{Math.round(d.min)}°</span>
            </p>
          </div>
        ))}
      </div>
      <p className="col-span-2 border-t border-white/[0.07] pt-2 text-xs text-white/65">
        🕐 {t.localTime}: <span className="font-semibold tabular-nums text-white">{time}</span> <span className="text-white/45">({diffText})</span>
      </p>
    </section>
  );
}
