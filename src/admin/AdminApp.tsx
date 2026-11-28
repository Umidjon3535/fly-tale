import type { Session } from '@supabase/supabase-js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { countryFlag } from '../data/countries';
import type { Partner, Place } from '../data/types';
import { SUPABASE_URL, supabaseEnabled } from '../services/supabase';
import { supabase } from './client';
import { inputCls } from './Fields';
import { PartnerEditor } from './PartnerEditor';
import { PlaceEditor } from './PlaceEditor';
import { emptyPartner, emptyPlace } from './validate';

interface Row<T> {
  id: string;
  data: T;
  published: boolean;
  updated_at: string;
}
type Tab = 'places' | 'partners';
type Editing<T> = { row: Row<T> | null; isNew: boolean } | null;

export function AdminApp() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) {
      setIsAdmin(null);
      return;
    }
    supabase
      .from('admins')
      .select('user_id')
      .eq('user_id', session.user.id)
      .maybeSingle()
      .then(({ data }) => setIsAdmin(!!data));
  }, [session]);

  if (!supabaseEnabled) return <Center>Supabase sozlanmagan: VITE_SUPABASE_URL va VITE_SUPABASE_KEY kerak.</Center>;
  if (session === undefined) return <Center>Yuklanmoqda…</Center>;
  if (!session) return <Login />;
  if (isAdmin === null) return <Center>Ruxsat tekshirilmoqda…</Center>;
  if (!isAdmin) return <NotAdmin email={session.user.email ?? ''} userId={session.user.id} />;
  return <Dashboard email={session.user.email ?? ''} />;
}

/** Kirgan, lekin hali admin emas: loyiha egasi uchun tayyor SQL va Supabase SQL muharririga havola */
function NotAdmin({ email, userId }: { email: string; userId: string }) {
  const [copied, setCopied] = useState(false);
  const sql = `insert into public.admins (user_id) values ('${userId}');`;
  const ref = new URL(SUPABASE_URL).hostname.split('.')[0];
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(sql);
      setCopied(true);
    } catch {
      window.prompt('SQL', sql);
    }
  };
  return (
    <div className="grid min-h-dvh place-items-center p-4">
      <div className="glass-strong w-full max-w-lg space-y-4 rounded-3xl p-6 text-sm text-white/85">
        <p>
          <b>{email}</b> hali admin emas.
        </p>
        <p className="text-white/70">Loyiha egasi bo‘lsangiz, o‘zingizni bir marta admin qilib qo‘ying:</p>
        <ol className="list-decimal space-y-2 pl-5 text-white/75">
          <li>
            <a className="font-semibold text-turquoise hover:underline" href={`https://supabase.com/dashboard/project/${ref}/sql/new`} target="_blank" rel="noopener noreferrer">
              Supabase SQL muharririni oching ↗
            </a>
          </li>
          <li>Quyidagi qatorni nusxalab, u yerga qo‘ying va «Run» tugmasini bosing:</li>
        </ol>
        <pre className="overflow-x-auto rounded-xl bg-night-800 p-3 text-xs text-gold-light"><code className="select-all">{sql}</code></pre>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={copy} className="btn-primary">{copied ? 'Nusxalandi ✓' : 'SQL’ni nusxalash'}</button>
          <button type="button" onClick={() => window.location.reload()} className="action-btn">Qayta tekshirish</button>
          <button type="button" onClick={() => supabase.auth.signOut()} className="action-btn ml-auto">Chiqish</button>
        </div>
      </div>
    </div>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return <div className="grid min-h-dvh place-items-center p-6 text-center text-white/85"><div>{children}</div></div>;
}

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [info, setInfo] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    const notConfirmed = err?.code === 'email_not_confirmed' || /not confirmed/i.test(err?.message ?? '');
    setUnconfirmed(notConfirmed);
    if (!err) return;
    if (notConfirmed) setError('Email hali tasdiqlanmagan. Pochtangizdagi Supabase xatidagi «Confirm your mail» havolasini bosing, keyin qayta kiring.');
    else if (err.message === 'Invalid login credentials') setError('Email yoki parol noto‘g‘ri');
    else setError(err.message);
  };

  const resend = async () => {
    const { error: err } = await supabase.auth.resend({ type: 'signup', email });
    if (err) setError(err.message);
    else setInfo('Tasdiqlash xati qayta yuborildi — pochtangizni (Spam bo‘limini ham) tekshiring.');
  };

  return (
    <div className="grid min-h-dvh place-items-center p-4">
      <form onSubmit={submit} className="glass-strong w-full max-w-sm space-y-3 rounded-3xl p-6">
        <h1 className="font-display text-xl">
          <span className="text-white">Fly</span>
          <span className="text-gradient">Tale</span> <span className="text-white/60">· admin</span>
        </h1>
        <input type="email" required autoComplete="username" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
        <input type="password" required autoComplete="current-password" placeholder="Parol" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
        {error && <p className="text-sm text-red-300">{error}</p>}
        {info && <p className="text-sm text-[#a8f0c4]">{info}</p>}
        <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? 'Kirilmoqda…' : 'Kirish'}</button>
        {unconfirmed && (
          <button type="button" onClick={resend} className="action-btn w-full justify-center">Tasdiqlash xatini qayta yuborish</button>
        )}
        <p className="text-[11px] text-white/45">Admin hisobi Supabase panelida yaratiladi (Authentication → Users → Add user).</p>
      </form>
    </div>
  );
}

function Dashboard({ email }: { email: string }) {
  const [tab, setTab] = useState<Tab>('places');
  const [places, setPlaces] = useState<Row<Place>[] | null>(null);
  const [partners, setPartners] = useState<Row<Partner>[] | null>(null);
  const [editPlace, setEditPlace] = useState<Editing<Place>>(null);
  const [editPartner, setEditPartner] = useState<Editing<Partner>>(null);
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pwOpen, setPwOpen] = useState(false);

  const flash = (ok: boolean, text: string) => {
    setMessage({ ok, text });
    window.setTimeout(() => setMessage(null), 4000);
  };

  const reload = useCallback(async () => {
    const [pl, pa] = await Promise.all([
      supabase.from('places').select('id,data,published,updated_at').order('id'),
      supabase.from('partners').select('id,data,published,updated_at').order('id'),
    ]);
    if (pl.error || pa.error) flash(false, (pl.error ?? pa.error)!.message);
    setPlaces((pl.data as Row<Place>[]) ?? []);
    setPartners((pa.data as Row<Partner>[]) ?? []);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!places) return [];
    if (!q) return places;
    return places.filter((r) => r.id.includes(q) || Object.values(r.data.name).some((n) => n.toLowerCase().includes(q)) || r.data.country.toLowerCase() === q);
  }, [places, query]);

  const savePlace = async (p: Place, published: boolean, isNew: boolean) => {
    setSaving(true);
    const { error } = isNew
      ? await supabase.from('places').insert({ id: p.id, data: p, published })
      : await supabase.from('places').update({ data: p, published }).eq('id', p.id);
    setSaving(false);
    if (error) return flash(false, error.code === '23505' ? `"${p.id}" ID band — boshqasini tanlang` : error.message);
    flash(true, `«${p.name.uz}» saqlandi`);
    setEditPlace(null);
    reload();
  };

  const savePartner = async (p: Partner, published: boolean, isNew: boolean) => {
    setSaving(true);
    const { error } = isNew
      ? await supabase.from('partners').insert({ id: p.id, data: p, published })
      : await supabase.from('partners').update({ data: p, published }).eq('id', p.id);
    setSaving(false);
    if (error) return flash(false, error.code === '23505' ? `"${p.id}" ID band` : error.message);
    flash(true, `«${p.name}» saqlandi`);
    setEditPartner(null);
    reload();
  };

  const remove = async (table: Tab, id: string, label: string) => {
    if (!window.confirm(`«${label}» butunlay o‘chirilsinmi? Buni qaytarib bo‘lmaydi.`)) return;
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) return flash(false, error.message);
    flash(true, `«${label}» o‘chirildi`);
    setEditPlace(null);
    setEditPartner(null);
    reload();
  };

  /** places.json va partners.json dagi yozuvlarni bazaga ko'chirish. Bazada bor yozuvlarga tegmaydi. */
  const importJson = async () => {
    const [{ default: jsonPlaces }, { default: jsonPartners }] = await Promise.all([import('../data/places.json'), import('../data/partners.json')]);
    const have = new Set(places?.map((r) => r.id));
    const missing = (jsonPlaces as unknown as Place[]).filter((p) => !have.has(p.id));
    const havePartners = new Set(partners?.map((r) => r.id));
    const missingPartners = (jsonPartners as Partner[]).filter((p) => !havePartners.has(p.id));
    if (missing.length + missingPartners.length === 0) return flash(true, 'Hammasi allaqachon bazada');
    if (!window.confirm(`places.json dan ${missing.length} ta joy va ${missingPartners.length} ta hamkor bazaga qo‘shilsinmi? Bazadagi mavjud yozuvlar o‘zgarmaydi.`)) return;
    setSaving(true);
    const r1 = missing.length ? await supabase.from('places').insert(missing.map((p) => ({ id: p.id, data: p, published: true }))) : { error: null };
    const r2 = missingPartners.length ? await supabase.from('partners').insert(missingPartners.map((p) => ({ id: p.id, data: p, published: true }))) : { error: null };
    setSaving(false);
    const err = r1.error ?? r2.error;
    if (err) flash(false, err.message);
    else flash(true, `${missing.length} ta joy va ${missingPartners.length} ta hamkor qo‘shildi`);
    reload();
  };

  const editing = tab === 'places' ? editPlace : editPartner;

  return (
    <div className="mx-auto max-w-6xl p-4 md:p-6">
      <header className="mb-6 flex flex-wrap items-center gap-3 border-b border-white/10 pb-4">
        <h1 className="font-display text-xl">
          <span className="text-white">Fly</span>
          <span className="text-gradient">Tale</span> <span className="text-white/60">· admin</span>
        </h1>
        <nav className="flex gap-1 rounded-xl border border-white/15 p-1">
          {(['places', 'partners'] as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setTab(t);
                setEditPlace(null);
                setEditPartner(null);
              }}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${tab === t ? 'bg-lojuvard text-white' : 'text-white/70 hover:text-white'}`}
            >
              {t === 'places' ? `Joylar (${places?.length ?? '…'})` : `Hamkorlar (${partners?.length ?? '…'})`}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span className="hidden text-xs text-white/50 md:inline">{email}</span>
          <a href="/" target="_blank" rel="noopener noreferrer" className="action-btn">Sayt ↗</a>
          <button type="button" onClick={() => setPwOpen(!pwOpen)} aria-expanded={pwOpen} className={`action-btn ${pwOpen ? 'is-active' : ''}`}>Parolni o‘zgartirish</button>
          <button type="button" onClick={() => supabase.auth.signOut()} className="action-btn">Chiqish</button>
        </div>
      </header>

      {pwOpen && <ChangePassword onDone={(ok, text) => { flash(ok, text); if (ok) setPwOpen(false); }} />}

      {message && (
        <p role="status" className={`mb-4 rounded-xl px-4 py-2 text-sm ${message.ok ? 'bg-[#5fd38d]/15 text-[#a8f0c4]' : 'bg-red-400/15 text-red-200'}`}>
          {message.text}
        </p>
      )}

      {editing ? (
        tab === 'places' && editPlace ? (
          <PlaceEditor
            key={editPlace.row?.id ?? 'new'}
            initial={editPlace.row?.data ?? emptyPlace()}
            initialPublished={editPlace.row?.published ?? true}
            isNew={editPlace.isNew}
            saving={saving}
            onSave={(p, pub) => savePlace(p, pub, editPlace.isNew)}
            onDelete={editPlace.row ? () => remove('places', editPlace.row!.id, editPlace.row!.data.name.uz) : undefined}
            onCancel={() => setEditPlace(null)}
          />
        ) : editPartner ? (
          <PartnerEditor
            key={editPartner.row?.id ?? 'new'}
            initial={editPartner.row?.data ?? emptyPartner()}
            initialPublished={editPartner.row?.published ?? true}
            isNew={editPartner.isNew}
            saving={saving}
            onSave={(p, pub) => savePartner(p, pub, editPartner.isNew)}
            onDelete={editPartner.row ? () => remove('partners', editPartner.row!.id, editPartner.row!.data.name) : undefined}
            onCancel={() => setEditPartner(null)}
          />
        ) : null
      ) : tab === 'places' ? (
        <section className="space-y-3">
          {places && places.length === 0 ? (
            <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-white/20 bg-white/[0.03] px-6 py-12 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-gold/15 text-2xl" aria-hidden="true">🗺️</span>
              <div className="max-w-md space-y-1">
                <p className="font-display text-lg text-white">Baza hozircha bo‘sh</p>
                <p className="text-sm text-white/65">
                  Sayt hozir places.json faylidagi joylar bilan ishlayapti. Ularni bazaga bir marta ko‘chiring — keyin hammasini shu yerda tahrirlaysiz.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" onClick={importJson} disabled={saving} className="btn-primary">
                  {saving ? 'Ko‘chirilmoqda…' : 'places.json dan import qilish'}
                </button>
                <button type="button" onClick={() => setEditPlace({ row: null, isNew: true })} className="action-btn h-11">+ Yangi joy</button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Qidirish: nomi, ID yoki mamlakat kodi" className={inputCls + ' h-11 min-w-0 flex-1 sm:max-w-sm'} />
              <button type="button" onClick={() => setEditPlace({ row: null, isNew: true })} className="btn-primary whitespace-nowrap">+ Yangi joy</button>
              <button type="button" onClick={importJson} disabled={saving || !places} className="action-btn h-11 whitespace-nowrap">places.json dan import</button>
              {places && <span className="ml-auto text-xs text-white/50">{filtered.length} / {places.length}</span>}
            </div>
          )}
          {places === null && <p className="text-sm text-white/50">Yuklanmoqda…</p>}
          {filtered.length > 0 && <ul className="divide-y divide-white/[0.07] overflow-hidden rounded-2xl border border-white/10">
            {filtered.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => setEditPlace({ row: r, isNew: false })} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-white/[0.05]">
                  <span aria-hidden="true">{countryFlag(r.data.country)}</span>
                  <span className="min-w-0 flex-1 truncate">
                    <span className="font-semibold text-white">{r.data.name.uz}</span> <span className="text-xs text-white/45">{r.id}</span>
                  </span>
                  {!r.published && <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-white/60">yashirin</span>}
                  <span className="text-[11px] text-white/40">{new Date(r.updated_at).toLocaleDateString('uz-UZ')}</span>
                </button>
              </li>
            ))}
          </ul>}
          {places && places.length > 0 && filtered.length === 0 && <p className="text-sm text-white/55">«{query}» bo‘yicha hech narsa topilmadi.</p>}
        </section>
      ) : (
        <section className="space-y-3">
          {partners && partners.length === 0 ? (
            <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-white/20 bg-white/[0.03] px-6 py-12 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-turquoise/15 text-2xl" aria-hidden="true">🤝</span>
              <div className="max-w-md space-y-1">
                <p className="font-display text-lg text-white">Hali hamkor yo‘q</p>
                <p className="text-sm text-white/65">Turoperator qo‘shsangiz, u tanlangan yo‘nalishlar bo‘yicha joy panelidagi «Hamkor kompaniyalar» bo‘limida chiqadi.</p>
              </div>
              <button type="button" onClick={() => setEditPartner({ row: null, isNew: true })} className="btn-primary">+ Yangi hamkor</button>
            </div>
          ) : (
            <button type="button" onClick={() => setEditPartner({ row: null, isNew: true })} className="btn-primary">+ Yangi hamkor</button>
          )}
          {!!partners?.length && <ul className="divide-y divide-white/[0.07] overflow-hidden rounded-2xl border border-white/10">
            {partners?.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => setEditPartner({ row: r, isNew: false })} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-white/[0.05]">
                  <span className="min-w-0 flex-1 truncate font-semibold text-white">{r.data.name}</span>
                  <span className="text-xs text-white/50">{r.data.countries.join(', ')}</span>
                  {r.data.verified && <span className="rounded-full bg-turquoise/20 px-2 py-0.5 text-[10px] text-turquoise">✓</span>}
                  {!r.published && <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-white/60">yashirin</span>}
                </button>
              </li>
            ))}
          </ul>}
        </section>
      )}
    </div>
  );
}

function ChangePassword({ onDone }: { onDone: (ok: boolean, text: string) => void }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) return onDone(false, 'Parol kamida 8 belgi bo‘lsin');
    if (pw !== pw2) return onDone(false, 'Parollar bir xil emas');
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    onDone(!error, error ? error.message : 'Parol o‘zgartirildi');
  };
  return (
    <form onSubmit={submit} className="mb-4 flex flex-wrap items-end gap-2 rounded-2xl border border-white/10 p-3">
      <input type="password" autoComplete="new-password" placeholder="Yangi parol (8+ belgi)" value={pw} onChange={(e) => setPw(e.target.value)} className={inputCls + ' max-w-xs'} />
      <input type="password" autoComplete="new-password" placeholder="Yana bir marta" value={pw2} onChange={(e) => setPw2(e.target.value)} className={inputCls + ' max-w-xs'} />
      <button type="submit" disabled={busy} className="btn-primary">{busy ? 'Saqlanmoqda…' : 'Saqlash'}</button>
    </form>
  );
}
