import type { ReactNode } from 'react';
import { LANGS, type L10n } from '../data/types';

export const inputCls =
  'w-full rounded-lg border border-white/15 bg-night-800/80 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-turquoise/70';

const LANG_LABEL = { uz: 'O‘zbekcha', ru: 'Ruscha', en: 'Inglizcha' } as const;

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-white/60">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-white/45">{hint}</span>}
    </label>
  );
}

/** Uch tilli maydon */
export function L10nField({ label, value, onChange, multiline, rows = 3, hint }: { label: string; value: L10n; onChange: (v: L10n) => void; multiline?: boolean; rows?: number; hint?: string }) {
  return (
    <fieldset className="rounded-xl border border-white/10 p-3">
      <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-white/60">{label}</legend>
      {hint && <p className="mb-2 text-[11px] text-white/45">{hint}</p>}
      <div className="grid gap-2 md:grid-cols-3">
        {LANGS.map((l) => (
          <label key={l} className="block">
            <span className="mb-0.5 block text-[11px] text-white/45">{LANG_LABEL[l]}</span>
            {multiline ? (
              <textarea rows={rows} value={value[l]} onChange={(e) => onChange({ ...value, [l]: e.target.value })} className={inputCls} />
            ) : (
              <input value={value[l]} onChange={(e) => onChange({ ...value, [l]: e.target.value })} className={inputCls} />
            )}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Ixtiyoriy uch tilli maydon (null — "aniq ma'lumot yo'q") */
export function OptionalL10nField({ label, value, onChange, nullHint }: { label: string; value: L10n | null; onChange: (v: L10n | null) => void; nullHint: string }) {
  return (
    <div className="rounded-xl border border-white/10 p-3">
      <label className="mb-2 flex items-center gap-2 text-sm text-white/85">
        <input type="checkbox" checked={value !== null} onChange={(e) => onChange(e.target.checked ? { uz: '', ru: '', en: '' } : null)} className="h-4 w-4 accent-[#1fb5c4]" />
        <span className="font-semibold">{label}</span>
      </label>
      {value === null ? <p className="text-xs text-white/45">{nullHint}</p> : <L10nField label={label} value={value} onChange={(v) => onChange(v)} />}
    </div>
  );
}

export function Issues({ errors, warnings }: { errors: string[]; warnings: string[] }) {
  if (!errors.length && !warnings.length) return null;
  return (
    <div className="space-y-2 text-sm">
      {errors.length > 0 && (
        <ul className="rounded-xl border border-red-400/50 bg-red-400/10 p-3 text-red-100">
          {errors.map((e) => (
            <li key={e}>• {e}</li>
          ))}
        </ul>
      )}
      {warnings.length > 0 && (
        <ul className="rounded-xl border border-gold/40 bg-gold/10 p-3 text-gold-light">
          {warnings.map((w) => (
            <li key={w}>• {w}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
