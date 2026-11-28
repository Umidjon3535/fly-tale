import { useMemo, useState } from 'react';
import { CONTACT } from '../config';
import type { TripPreset } from './BudgetFinder';
import { countryName } from '../data/countries';
import type { Place, TravelStyle, VisaStatus } from '../data/types';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { useI18n } from '../i18n/I18nContext';
import { distanceKm, type LatLng } from '../lib/geo';
import { Icon, type IconName } from '../lib/icons';
import {
  addDays,
  estimateTrip,
  flightsUrl,
  formatRangeUsd,
  formatRangeUzs,
  formatUsd,
  hotelsUrl,
  type Range,
  partnersFor,
  recommendedNights,
  TRAIN_URL,
  travel,
} from '../lib/tripCost';

interface Props {
  place: Place;
  home: LatLng;
  onToast: (msg: string) => void;
  /** Byudjet qidiruvidan kelgan kechalar soni va sana */
  preset?: TripPreset;
}

interface TripPrefs {
  origin: string;
  travelers: number;
  style: TravelStyle;
}

const VISA_UI: Record<VisaStatus, { color: string; icon: IconName }> = {
  domestic: { color: '#5fd38d', icon: 'pin' },
  free: { color: '#5fd38d', icon: 'sparkle' },
  evisa: { color: '#1fb5c4', icon: 'globe' },
  required: { color: '#e2a63b', icon: 'ticket' },
  check: { color: '#ff9f7a', icon: 'info' },
};

const toInputDate = (d: Date) => d.toISOString().slice(0, 10);

export function TripPlanner({ place, home, onToast, preset }: Props) {
  const { t, tr, lang } = useI18n();

  // Foydalanuvchiga eng yaqin aeroport — standart jo'nash nuqtasi
  const nearestOrigin = useMemo(
    () => [...travel.origins].sort((a, b) => distanceKm(home, a) - distanceKm(home, b))[0]?.airport ?? 'TAS',
    [home],
  );
  const [prefs, setPrefs] = useLocalStorage<TripPrefs>('tg:trip', { origin: nearestOrigin, travelers: 2, style: 'standard' });
  const origin = travel.origins.find((o) => o.airport === prefs.origin) ?? travel.origins[0];
  const [nights, setNights] = useState(() => preset?.nights ?? recommendedNights(place, origin));
  const [date, setDate] = useState(() => preset?.date ?? toInputDate(addDays(new Date(), 30)));

  const est = useMemo(
    () => estimateTrip({ place, origin, nights, travelers: prefs.travelers, style: prefs.style, depart: new Date(date + 'T00:00:00') }),
    [place, origin, nights, prefs.travelers, prefs.style, date],
  );
  const partnerList = useMemo(() => partnersFor(place.country), [place.country]);

  const visa = est.country?.visa ?? 'check';
  const visaText =
    visa === 'domestic' ? t.visaDomestic
    : visa === 'free' ? t.visaFree
    : visa === 'evisa' ? t.visaEvisa
    : visa === 'required' ? (est.country?.visaType === 'schengen' ? t.visaSchengen : t.visaRequired)
    : t.visaCheck;
  const visaUi = VISA_UI[visa];
  const departDate = new Date(date + 'T00:00:00');
  const c = est.costs;
  const usd = (x: Range) => formatRangeUsd(x, lang);
  const pct = (k: number) => String(Math.round(Math.abs(k - 1) * 100));
  const priceNotes = [
    est.seasonK > 1.04 ? t.seasonHigh.replace('{p}', pct(est.seasonK)) : est.seasonK < 0.96 ? t.seasonLow.replace('{p}', pct(est.seasonK)) : null,
    est.leadK > 1.04 ? t.leadLate.replace('{p}', pct(est.leadK)) : est.leadK < 0.96 ? t.leadEarly.replace('{p}', pct(est.leadK)) : null,
  ].filter((x): x is string => !!x);
  const styleLabel = { budget: t.styleBudget, standard: t.styleStandard, comfort: t.styleComfort };
  const destCity = tr(place.city).split(/[(/]/)[0].trim();

  const budgetText = formatRangeUsd(est.total, lang) + (formatRangeUzs(est.total, lang) ? ` (≈ ${formatRangeUzs(est.total, lang)})` : '');
  const requestText = t.requestText
      .replace('{place}', tr(place.name))
      .replace('{country}', countryName(place.country, lang))
      .replace('{from}', tr(origin.name))
      .replace('{date}', date)
      .replace('{nights}', String(nights))
      .replace('{people}', String(prefs.travelers))
      .replace('{style}', styleLabel[prefs.style])
      .replace('{budget}', budgetText);
  const copyRequest = async () => {
    try {
      await navigator.clipboard.writeText(requestText);
      onToast(t.requestCopied);
    } catch {
      window.prompt(t.requestBtn, requestText);
    }
  };
  // Telegram'ning "ulashish" oynasi: foydalanuvchi istalgan turoperator yoki do'stini tanlaydi
  const telegramShareUrl = `https://t.me/share/url?url=${encodeURIComponent(location.origin + '/?place=' + place.id)}&text=${encodeURIComponent(requestText)}`;
  const operatorsSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(t.operatorsQuery.replace('{country}', countryName(place.country, lang)))}`;

  const hours = est.travelHours < 1 ? est.travelHours.toFixed(1) : Math.round(est.travelHours);

  return (
    <div className="space-y-5">
      {/* 1. Viza */}
      <section className="rounded-2xl border p-4" style={{ borderColor: visaUi.color + '66', background: visaUi.color + '14' }}>
        <div className="flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full" style={{ background: visaUi.color + '30', color: visaUi.color }}>
            <Icon name={visaUi.icon} size={18} />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/55">{t.visa}</p>
            <p className="font-semibold text-white">{visaText}</p>
            {visa !== 'domestic' && <p className="mt-1 text-xs leading-relaxed text-white/65">{visa === 'free' ? t.visaFreeHint + ' ' : ''}{t.visaHint}</p>}
            {est.country?.visaUrl && (
              <a href={est.country.visaUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-turquoise hover:underline">
                {t.visaOfficial} ↗
              </a>
            )}
          </div>
        </div>
      </section>

      {/* 2. Parametrlar */}
      <section className="grid grid-cols-2 gap-3">
        <Field label={t.tripFrom}>
          <select
            value={origin.airport}
            onChange={(e) => setPrefs({ ...prefs, origin: e.target.value })}
            className="h-11 w-full rounded-xl border border-white/15 bg-night-800/80 px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-turquoise/70"
          >
            {travel.origins.map((o) => (
              <option key={o.airport} value={o.airport}>
                {tr(o.name)} ({o.airport})
              </option>
            ))}
          </select>
        </Field>
        <Field label={t.tripDate}>
          <input
            type="date"
            value={date}
            min={toInputDate(new Date())}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="h-11 w-full rounded-xl border border-white/15 bg-night-800/80 px-3 text-sm text-white [color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-turquoise/70"
          />
        </Field>
        <Field label={t.tripNights}>
          <Stepper value={nights} min={1} max={30} onChange={setNights} />
        </Field>
        <Field label={t.tripTravelers}>
          <Stepper value={prefs.travelers} min={1} max={10} onChange={(v) => setPrefs({ ...prefs, travelers: v })} />
        </Field>
        <div className="col-span-2">
          <Field label={t.tripStyle}>
            <div role="radiogroup" className="grid grid-cols-3 gap-1 rounded-xl border border-white/15 bg-night-800/60 p-1">
              {(['budget', 'standard', 'comfort'] as TravelStyle[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={prefs.style === s}
                  onClick={() => setPrefs({ ...prefs, style: s })}
                  className={`h-9 rounded-lg text-xs font-semibold transition ${prefs.style === s ? 'bg-lojuvard text-white shadow-[0_0_0_1px_rgba(31,181,196,0.6)]' : 'text-white/70 hover:text-white'}`}
                >
                  {styleLabel[s]}
                </button>
              ))}
            </div>
          </Field>
        </div>
      </section>

      {/* 3. Yo'l */}
      <section className="grid grid-cols-2 gap-2 text-sm">
        <Info icon="route" label={t.distance} value={`${Math.round(est.km).toLocaleString(lang)} ${t.km}`} />
        <Info
          icon={est.mode === 'flight' ? 'plane' : 'clock'}
          label={t.travelTime}
          value={`~${hours} ${t.hoursShort}`}
          sub={est.mode === 'flight' && est.km > 4000 ? t.transferLikely : undefined}
        />
      </section>

      {/* 4. Xarajatlar */}
      <section className="overflow-hidden rounded-2xl border border-white/10">
        <dl className="divide-y divide-white/[0.07] text-sm">
          <CostRow
            label={est.mode === 'flight' ? t.costTransportFlight : t.costTransportGround}
            value={usd(c.transport)}
            sub={`${usd(est.transportPerPerson)} × ${prefs.travelers} · ${est.mode === 'flight' ? (est.fareFromTable ? t.fareTable : t.fareModel) : t.fareModel}${est.feeder ? ' ' + t.feederNote : ''}`}
          />
          <CostRow
            label={t.costHotel}
            value={usd(c.hotel)}
            sub={t.costHotelHint.replace('{rooms}', String(est.rooms)).replace('{nights}', String(nights)).replace('{price}', formatUsd(est.hotelPerNight, lang))}
          />
          <CostRow
            label={t.costFood}
            value={usd(c.food)}
            sub={t.costFoodHint.replace('{days}', String(est.days)).replace('{people}', String(prefs.travelers)).replace('{daily}', formatUsd(est.dailyPerPerson, lang))}
          />
          {c.transfer.max > 0 && <CostRow label={t.costTransfer} value={usd(c.transfer)} />}
          <CostRow label={t.costEntryEst} value={usd(c.entry)} />
          {c.visa.max > 0 && <CostRow label={t.costVisaFee} value={usd(c.visa)} />}
          {est.visaUnknown && <CostRow label={t.costVisaFee} value={t.costVisaUnknown} muted />}
          {c.insurance.max > 0 && <CostRow label={t.costInsurance} value={usd(c.insurance)} />}
          <CostRow label={t.costContingencyP.replace('{p}', String(Math.round(travel.costModel.contingency * 100)))} value={usd(c.contingency)} />
        </dl>
        <div className="bg-gradient-to-r from-lojuvard/60 to-night-800/40 px-4 py-3">
          <p className="text-xs uppercase tracking-wider text-white/60">{t.costTotal}</p>
          <p className="font-display text-xl text-gold-light">{usd(est.total)}</p>
          {formatRangeUzs(est.total, lang) && <p className="text-sm font-semibold text-white/85">≈ {formatRangeUzs(est.total, lang)}</p>}
          <p className="text-xs text-white/65">
            ≈ {usd(est.perPerson)} {t.costPerPerson}
          </p>
        </div>
      </section>
      {priceNotes.length > 0 && (
        <ul className="space-y-1 text-xs text-gold-light/90">
          {priceNotes.map((n) => (
            <li key={n}>• {n}</li>
          ))}
        </ul>
      )}
      <p className="text-[11px] leading-relaxed text-white/50">
        {t.estimateNote} {t.dataReviewed}: {travel.lastReviewed}.
      </p>

      {/* 5. Haqiqiy narxlar */}
      <section>
        <h3 className="font-display mb-2 text-base text-gold-light">{t.checkPrices}</h3>
        <div className="flex flex-wrap gap-2">
          {est.mode === 'flight' ? (
            <a className="action-btn" target="_blank" rel="noopener noreferrer" href={flightsUrl(origin.airport, place.airport, departDate, nights, prefs.travelers)}>
              <Icon name="plane" size={16} /> {t.searchFlights}
            </a>
          ) : (
            <a className="action-btn" target="_blank" rel="noopener noreferrer" href={TRAIN_URL}>
              <Icon name="route" size={16} /> {t.searchTrains}
            </a>
          )}
          <a className="action-btn" target="_blank" rel="noopener noreferrer" href={hotelsUrl(destCity, departDate, nights, prefs.travelers)}>
            <Icon name="pin" size={16} /> {t.searchHotels}
          </a>
        </div>
      </section>

      {/* 6. Hamkorlar */}
      <section>
        <h3 className="font-display mb-2 text-base text-gold-light">{t.partnersTitle}</h3>
        {partnerList.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-sm">
            <p className="text-white/80">{t.partnersEmptyHelp}</p>
            <ol className="mt-2 space-y-1 text-xs text-white/60">
              <li>1. {t.partnersStep1}</li>
              <li>2. {t.partnersStep2}</li>
            </ol>
            <a className="action-btn mt-3" target="_blank" rel="noopener noreferrer" href={operatorsSearchUrl}>
              <Icon name="search" size={16} /> {t.findOperators}
            </a>
            {(CONTACT.telegram || CONTACT.email) && (
              <a
                href={CONTACT.telegram ? `https://t.me/${CONTACT.telegram}` : `mailto:${CONTACT.email}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 block text-xs font-semibold text-turquoise hover:underline"
              >
                {t.becomePartner} →
              </a>
            )}
          </div>
        ) : (
          <ul className="space-y-2">
            {partnerList.map((p) => (
              <li key={p.id} className="rounded-2xl bg-white/[0.05] p-3">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white">{p.name}</span>
                  {p.verified && <span className="rounded-full bg-turquoise/20 px-2 py-0.5 text-[10px] font-bold text-turquoise">✓ {t.verifiedPartner}</span>}
                </div>
                {p.description && <p className="mt-1 text-xs text-white/65">{tr(p.description)}</p>}
                <p className="mt-1 text-xs text-white/55">{p.services.map((s) => t.svc[s]).join(' · ')}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {p.telegram && <a className="action-btn" target="_blank" rel="noopener noreferrer" href={`https://t.me/${p.telegram}`}>Telegram</a>}
                  {p.phone && <a className="action-btn" href={`tel:${p.phone.replace(/\s/g, '')}`}>{p.phone}</a>}
                  {p.website && <a className="action-btn" target="_blank" rel="noopener noreferrer" href={p.website}>{t.contactPartner} ↗</a>}
                </div>
              </li>
            ))}
          </ul>
        )}
        <details className="group mt-3 rounded-2xl border border-white/10 bg-white/[0.03]">
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-2.5 text-xs font-semibold text-white/75 hover:text-white">
            {t.requestPreview}
            <Icon name="chevronDown" size={14} className="transition group-open:rotate-180" />
          </summary>
          <p className="whitespace-pre-line px-4 pb-3 text-xs leading-relaxed text-white/70">{requestText}</p>
        </details>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <a href={telegramShareUrl} target="_blank" rel="noopener noreferrer" className="btn-primary justify-center">
            <Icon name="share" size={16} /> {t.requestTelegram}
          </a>
          <button type="button" onClick={copyRequest} className="action-btn justify-center">
            {t.requestCopy}
          </button>
        </div>
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/60">{label}</span>
      {children}
    </label>
  );
}

function Stepper({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="flex h-11 items-center justify-between rounded-xl border border-white/15 bg-night-800/80 px-1">
      <button type="button" aria-label="−" disabled={value <= min} onClick={() => onChange(value - 1)} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-white/10 disabled:opacity-30">
        <Icon name="minus" size={16} />
      </button>
      <span className="text-base font-bold tabular-nums" aria-live="polite">{value}</span>
      <button type="button" aria-label="+" disabled={value >= max} onClick={() => onChange(value + 1)} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-white/10 disabled:opacity-30">
        <Icon name="plus" size={16} />
      </button>
    </div>
  );
}

function Info({ icon, label, value, sub }: { icon: IconName; label: string; value: string; sub?: string }) {
  return (
    <div className="flex items-start gap-2 rounded-xl bg-white/[0.05] px-3 py-2.5">
      <Icon name={icon} size={16} className="mt-0.5 shrink-0 text-turquoise" />
      <div className="min-w-0">
        <p className="text-[11px] text-white/55">{label}</p>
        <p className="font-semibold text-white">{value}</p>
        {sub && <p className="text-[11px] text-white/50">{sub}</p>}
      </div>
    </div>
  );
}

function CostRow({ label, value, sub, muted }: { label: string; value: string; sub?: string; muted?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 py-2.5">
      <dt className="min-w-0">
        <span className="text-white/85">{label}</span>
        {sub && <span className="block text-[11px] text-white/50">{sub}</span>}
      </dt>
      <dd className={`shrink-0 text-right ${muted ? 'max-w-[45%] text-xs text-gold-light/90' : 'font-semibold tabular-nums text-white'}`}>{value}</dd>
    </div>
  );
}
