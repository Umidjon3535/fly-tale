import { useMemo, useState } from 'react';
import type { Partner, PartnerService } from '../data/types';
import { translations } from '../i18n/translations';
import { Field, inputCls, Issues, L10nField } from './Fields';
import { emptyL10n, validatePartner } from './validate';

const SERVICES: PartnerService[] = ['visa', 'tour', 'flight', 'hotel', 'guide', 'transfer'];

interface Props {
  initial: Partner;
  initialPublished: boolean;
  isNew: boolean;
  saving: boolean;
  onSave: (partner: Partner, published: boolean) => void;
  onDelete?: () => void;
  onCancel: () => void;
}

export function PartnerEditor({ initial, initialPublished, isNew, saving, onSave, onDelete, onCancel }: Props) {
  const [p, setP] = useState<Partner>(() => ({ ...structuredClone(initial), description: initial.description ?? emptyL10n() }));
  const [published, setPublished] = useState(initialPublished);
  const [countriesText, setCountriesText] = useState(initial.countries.join(', '));
  const [tried, setTried] = useState(false);
  const set = <K extends keyof Partner>(k: K, v: Partner[K]) => setP((x) => ({ ...x, [k]: v }));
  const issues = useMemo(() => validatePartner(p), [p]);
  const svc = translations.uz.svc;

  const save = () => {
    setTried(true);
    if (issues.errors.length) return;
    // Bo'sh ixtiyoriy maydonlarni saqlamaymiz
    const clean: Partner = { ...p };
    for (const k of ['phone', 'telegram', 'website'] as const) if (!clean[k]?.trim()) delete clean[k];
    if (clean.description && !Object.values(clean.description).some((x) => x.trim())) delete clean.description;
    onSave(clean, published);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-display text-xl text-gold-light">{isNew ? 'Yangi hamkor' : p.name}</h2>
        <label className="ml-auto flex items-center gap-2 text-sm">
          <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} className="h-4 w-4 accent-[#1fb5c4]" />
          Saytda ko‘rsatish
        </label>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="ID">
          <input value={p.id} disabled={!isNew} onChange={(e) => set('id', e.target.value.toLowerCase())} className={inputCls + ' disabled:opacity-60'} placeholder="silk-tour" />
        </Field>
        <Field label="Kompaniya nomi">
          <input value={p.name} onChange={(e) => set('name', e.target.value)} className={inputCls} placeholder="Silk Tour MChJ" />
        </Field>
        <Field label="Yo‘nalishlar (mamlakat kodlari)" hint="Vergul bilan: TR, AE, GE. Barcha yo‘nalishlar uchun: *">
          <input
            value={countriesText}
            onChange={(e) => {
              setCountriesText(e.target.value);
              set('countries', e.target.value.split(',').map((x) => x.trim().toUpperCase()).filter(Boolean));
            }}
            className={inputCls}
          />
        </Field>
        <Field label="Xizmatlar">
          <div className="flex flex-wrap gap-2">
            {SERVICES.map((s) => (
              <label key={s} className="flex items-center gap-1.5 rounded-lg border border-white/15 px-2 py-1.5 text-sm">
                <input
                  type="checkbox"
                  checked={p.services.includes(s)}
                  onChange={(e) => set('services', e.target.checked ? [...p.services, s] : p.services.filter((x) => x !== s))}
                  className="h-4 w-4 accent-[#1fb5c4]"
                />
                {svc[s]}
              </label>
            ))}
          </div>
        </Field>
        <Field label="Telegram (username, @siz)">
          <input value={p.telegram ?? ''} onChange={(e) => set('telegram', e.target.value.replace(/^@/, ''))} className={inputCls} />
        </Field>
        <Field label="Telefon">
          <input value={p.phone ?? ''} onChange={(e) => set('phone', e.target.value)} className={inputCls} placeholder="+998 …" />
        </Field>
        <Field label="Sayt">
          <input value={p.website ?? ''} onChange={(e) => set('website', e.target.value)} className={inputCls} placeholder="https://…" />
        </Field>
        <Field label="Tekshirilgan">
          <label className="flex h-[38px] items-center gap-2 text-sm">
            <input type="checkbox" checked={p.verified} onChange={(e) => set('verified', e.target.checked)} className="h-4 w-4 accent-[#1fb5c4]" />
            Shartnoma bor / hujjatlari tekshirilgan
          </label>
        </Field>
      </div>
      <L10nField label="Qisqa tavsif (ixtiyoriy)" value={p.description ?? emptyL10n()} onChange={(v) => set('description', v)} multiline rows={2} />

      {tried && <Issues errors={issues.errors} warnings={issues.warnings} />}

      <div className="flex flex-wrap gap-2 border-t border-white/10 pt-3">
        <button type="button" onClick={save} disabled={saving} className="btn-primary">{saving ? 'Saqlanmoqda…' : 'Saqlash'}</button>
        <button type="button" onClick={onCancel} className="action-btn">Bekor qilish</button>
        {onDelete && (
          <button type="button" onClick={onDelete} className="ml-auto rounded-lg px-3 py-2 text-sm font-semibold text-red-300 hover:bg-red-400/10">O‘chirish</button>
        )}
      </div>
    </div>
  );
}
