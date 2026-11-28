import { useMemo, useState } from 'react';
import { COUNTRY_CONTINENT } from '../data/countries';
import { CATEGORIES, type Place } from '../data/types';
import { translations } from '../i18n/translations';
import { Field, inputCls, Issues, L10nField, OptionalL10nField } from './Fields';
import { emptyL10n, validatePlace } from './validate';

interface Props {
  initial: Place;
  initialPublished: boolean;
  isNew: boolean;
  saving: boolean;
  onSave: (place: Place, published: boolean) => void;
  onDelete?: () => void;
  onCancel: () => void;
}

const num = (s: string) => (s.trim() === '' || s.trim() === '-' ? NaN : Number(s));

export function PlaceEditor({ initial, initialPublished, isNew, saving, onSave, onDelete, onCancel }: Props) {
  const [p, setP] = useState<Place>(() => structuredClone(initial));
  const [published, setPublished] = useState(initialPublished);
  const [latText, setLatText] = useState(String(initial.lat));
  const [lngText, setLngText] = useState(String(initial.lng));
  const [tagsText, setTagsText] = useState(initial.tags.join(', '));
  const [tried, setTried] = useState(false);
  const set = <K extends keyof Place>(k: K, v: Place[K]) => setP((x) => ({ ...x, [k]: v }));

  const issues = useMemo(() => validatePlace(p), [p]);
  const cat = translations.uz.cat;

  const save = () => {
    setTried(true);
    if (issues.errors.length === 0) onSave(p, published);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-display text-xl text-gold-light">{isNew ? 'Yangi joy' : p.name.uz || p.id}</h2>
        <label className="ml-auto flex items-center gap-2 text-sm">
          <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} className="h-4 w-4 accent-[#1fb5c4]" />
          Saytda ko‘rsatish (chop etilgan)
        </label>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <Field label="ID" hint="Havolada ishlatiladi: ?place=ID. Keyin o‘zgartirib bo‘lmaydi.">
          <input value={p.id} disabled={!isNew} onChange={(e) => set('id', e.target.value.toLowerCase())} className={inputCls + ' disabled:opacity-60'} placeholder="mir-i-arab" />
        </Field>
        <Field label="Mamlakat (ISO)" hint={COUNTRY_CONTINENT[p.country] ? undefined : 'Ro‘yxatda yo‘q mamlakat'}>
          <input list="countries" value={p.country} onChange={(e) => set('country', e.target.value.toUpperCase().slice(0, 2))} className={inputCls} />
          <datalist id="countries">
            {Object.keys(COUNTRY_CONTINENT).map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
        <Field label="Turkum">
          <select value={p.category} onChange={(e) => set('category', e.target.value as Place['category'])} className={inputCls}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{cat[c]}</option>
            ))}
          </select>
        </Field>
        <Field label="Aeroport (IATA)" hint="Eng yaqin xalqaro aeroport">
          <input value={p.airport} onChange={(e) => set('airport', e.target.value.toUpperCase().slice(0, 3))} className={inputCls} placeholder="BHK" />
        </Field>
        <Field label="Kenglik (lat)" hint="Google Maps’dan: o‘ng tugma → koordinata">
          <input
            inputMode="decimal"
            value={latText}
            onChange={(e) => {
              setLatText(e.target.value);
              set('lat', num(e.target.value));
            }}
            className={inputCls}
          />
        </Field>
        <Field label="Uzunlik (lng)">
          <input
            inputMode="decimal"
            value={lngText}
            onChange={(e) => {
              setLngText(e.target.value);
              set('lng', num(e.target.value));
            }}
            className={inputCls}
          />
        </Field>
        <Field label="UNESCO">
          <label className="flex h-[38px] items-center gap-2 text-sm">
            <input type="checkbox" checked={p.unesco} onChange={(e) => set('unesco', e.target.checked)} className="h-4 w-4 accent-[#1fb5c4]" />
            Jahon merosi ro‘yxatida
          </label>
        </Field>
        <Field label="Xaritada">
          {Number.isFinite(p.lat) && Number.isFinite(p.lng) && (p.lat || p.lng) ? (
            <a className="action-btn h-[38px]" href={`https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`} target="_blank" rel="noopener noreferrer">
              Google Maps’da tekshirish ↗
            </a>
          ) : (
            <span className="text-xs text-white/45">Koordinata kiriting</span>
          )}
        </Field>
      </div>

      <L10nField label="Nomi" value={p.name} onChange={(v) => set('name', v)} />
      <L10nField label="Shahar" value={p.city} onChange={(v) => set('city', v)} />
      <L10nField label="Davr (matn)" value={p.era} onChange={(v) => set('era', v)} hint="Masalan: «1530-yillar», «mil. avv. IV asr»" />

      <fieldset className="rounded-xl border border-white/10 p-3">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-white/60">Vaqt chizig‘i uchun yillar</legend>
        <label className="mb-2 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={p.years === null || p.years === undefined} onChange={(e) => set('years', e.target.checked ? null : [1500, 1500])} className="h-4 w-4 accent-[#1fb5c4]" />
          Tabiat obyekti (yili yo‘q)
        </label>
        {p.years && (
          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Boshlanish" hint="Miloddan avvalgi — manfiy son (−500)">
              <input type="number" value={p.years[0]} onChange={(e) => set('years', [Number(e.target.value), p.years![1]])} className={inputCls} />
            </Field>
            <Field label="Tugash" hint="Bo‘sh — hozirgacha (muzey, shahar)">
              <input
                type="number"
                value={p.years[1] ?? ''}
                onChange={(e) => set('years', [p.years![0], e.target.value === '' ? null : Number(e.target.value)])}
                className={inputCls}
              />
            </Field>
          </div>
        )}
      </fieldset>

      <L10nField label="Qisqa tavsif (2–3 gap)" value={p.short} onChange={(v) => set('short', v)} multiline />
      <L10nField label="Batafsil tarix" value={p.history} onChange={(v) => set('history', v)} multiline rows={6} />

      <fieldset className="space-y-2 rounded-xl border border-white/10 p-3">
        <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-white/60">Qiziqarli faktlar (3–5 ta)</legend>
        {p.facts.map((f, i) => (
          <div key={i} className="flex items-start gap-2">
            <div className="flex-1">
              <L10nField label={`${i + 1}-fakt`} value={f} onChange={(v) => set('facts', p.facts.map((x, j) => (j === i ? v : x)))} multiline rows={2} />
            </div>
            <button type="button" onClick={() => set('facts', p.facts.filter((_, j) => j !== i))} className="mt-3 rounded-lg px-2 py-1 text-xs text-red-300 hover:bg-red-400/10" disabled={p.facts.length <= 1}>
              O‘chirish
            </button>
          </div>
        ))}
        <button type="button" onClick={() => set('facts', [...p.facts, emptyL10n()])} className="action-btn">+ Fakt qo‘shish</button>
      </fieldset>

      <OptionalL10nField label="Ish vaqti" value={p.hours} onChange={(v) => set('hours', v)} nullHint="Aniq bilmasangiz — belgilamang. Saytda «Tekshirish kerak» chiqadi." />
      <OptionalL10nField label="Kirish narxi" value={p.price} onChange={(v) => set('price', v)} nullHint="Aniq bilmasangiz — belgilamang." />
      <OptionalL10nField label="Eng yaxshi mavsum" value={p.bestSeason} onChange={(v) => set('bestSeason', v)} nullHint="Belgilanmagan." />

      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Wikimedia so‘rovi (inglizcha)" hint="commons.wikimedia.org da sinab ko‘ring — natijalar joyga mos bo‘lsin">
          <input value={p.wikimediaQuery} onChange={(e) => set('wikimediaQuery', e.target.value)} className={inputCls} placeholder="Mir-i-Arab Madrasa Bukhara" />
        </Field>
        <Field label="Teglar (vergul bilan)" hint="Qidiruv uchun: boshqa yozilishlar, shahar nomlari">
          <input
            value={tagsText}
            onChange={(e) => {
              setTagsText(e.target.value);
              set('tags', e.target.value.split(',').map((x) => x.trim()).filter(Boolean));
            }}
            className={inputCls}
          />
        </Field>
      </div>

      {(tried || !isNew) && <Issues errors={issues.errors} warnings={issues.warnings} />}

      <div className="sticky bottom-0 flex flex-wrap gap-2 border-t border-white/10 bg-night-950/95 py-3 backdrop-blur">
        <button type="button" onClick={save} disabled={saving} className="btn-primary">
          {saving ? 'Saqlanmoqda…' : 'Saqlash'}
        </button>
        <button type="button" onClick={onCancel} className="action-btn">Bekor qilish</button>
        {!isNew && p.id && (
          <a className="action-btn" href={`/?place=${encodeURIComponent(p.id)}`} target="_blank" rel="noopener noreferrer">Saytda ochish ↗</a>
        )}
        {onDelete && (
          <button type="button" onClick={onDelete} className="ml-auto rounded-lg px-3 py-2 text-sm font-semibold text-red-300 hover:bg-red-400/10">
            O‘chirish
          </button>
        )}
      </div>
    </div>
  );
}
