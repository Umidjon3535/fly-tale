/**
 * Vercel Routing Middleware: ?place=<id> havolasi ulashilganda (Telegram, Facebook, WhatsApp)
 * HTML'dagi sarlavha, tavsif va rasmni shu joy ma'lumotlari bilan almashtiradi.
 * Ilovaning o'zi o'zgarmaydi — faqat <head> dagi meta teglar.
 */
import places from './src/data/places.json' with { type: 'json' };

export const config = { matcher: '/' };

const byId = new Map(places.map((p) => [p.id, p]));
const LANGS = ['uz', 'ru', 'en'];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function pickLang(request, url) {
  const q = url.searchParams.get('lang');
  if (LANGS.includes(q)) return q;
  const al = (request.headers.get('accept-language') || '').toLowerCase();
  if (al.startsWith('ru')) return 'ru';
  if (al.startsWith('en')) return 'en';
  return 'uz';
}

/** Wikimedia Commons'dan birinchi rasm (1200px). Sekin bo'lsa — null, sahifa kutib qolmaydi. */
async function commonsImage(query) {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    generator: 'search',
    gsrsearch: `filetype:bitmap ${query}`,
    gsrnamespace: '6',
    gsrlimit: '1',
    prop: 'imageinfo',
    iiprop: 'url',
    iiurlwidth: '1200',
    origin: '*',
  });
  try {
    const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, {
      headers: { 'User-Agent': 'FlyTale/1.0 (link preview)' },
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const page = Object.values(data?.query?.pages ?? {})[0];
    return page?.imageinfo?.[0]?.thumburl ?? null;
  } catch {
    return null;
  }
}

function setMeta(html, attr, key, value) {
  const re = new RegExp(`<meta ${attr}="${key}" content="[^"]*" />`);
  const tag = `<meta ${attr}="${key}" content="${esc(value)}" />`;
  return re.test(html) ? html.replace(re, tag) : html.replace('</head>', `    ${tag}\n  </head>`);
}

/** Admin panelda qo'shilgan (places.json da yo'q) joyni Supabase'dan olish */
async function placeFromSupabase(id) {
  const base = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_KEY;
  if (!base || !key || !/^[a-z0-9-]+$/.test(id)) return null;
  try {
    const res = await fetch(`${base}/rest/v1/places?select=data&published=is.true&id=eq.${id}`, {
      headers: { apikey: key },
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return null;
    return (await res.json())[0]?.data ?? null;
  } catch {
    return null;
  }
}

export default async function middleware(request) {
  const url = new URL(request.url);
  const id = url.searchParams.get('place') ?? '';
  const place = id ? (byId.get(id) ?? (await placeFromSupabase(id))) : null;
  if (!place) return; // oddiy kirish — o'zgarishsiz, kechikishsiz
  // Ichki so'rovning o'zi middleware'ga qaytib kelmasligi uchun /index.html dan olamiz
  // Himoyalangan (preview) deploy'larda ruxsat cookie'si va bypass sarlavhasini uzatamiz
  const headers = new Headers();
  for (const h of ['cookie', 'authorization', 'x-vercel-protection-bypass']) {
    const v = request.headers.get(h);
    if (v) headers.set(h, v);
  }
  const res = await fetch(new URL('/index.html', url.origin), { headers });
  if (!res.ok) return; // xato bo'lsa — odatiy javob
  let html = await res.text();
  // Kutilmagan sahifa (masalan, kirish sahifasi) qaytsa — tegmaymiz
  if (!html.includes('<div id="root"></div>')) return;

  const lang = pickLang(request, url);
  let image = `${url.origin}/icon-512.png`;
  let card = 'summary';
  const title = `${place.name[lang]} — FlyTale`;
  const desc = place.short[lang];
  const found = await commonsImage(place.wikimediaQuery);
  if (found) {
    image = found;
    card = 'summary_large_image';
  }
  html = html
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${esc(desc)}" />`);
  html = setMeta(html, 'property', 'og:title', title);
  html = setMeta(html, 'property', 'og:description', desc);
  html = setMeta(html, 'property', 'og:url', `${url.origin}/?place=${encodeURIComponent(place.id)}`);
  html = setMeta(html, 'property', 'og:image', image);
  html = setMeta(html, 'name', 'twitter:card', card);

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      // Har bir deploy o'z keshiga ega; ilova yangilanishi kechikmasligi uchun qisqa muddat
      'Cache-Control': 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400',
    },
  });
}
