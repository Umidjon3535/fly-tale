import { afterEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import middleware from './middleware.js';

const INDEX = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');

function mockFetch({ image = 'https://upload.wikimedia.org/x/1200px-Registan.jpg', commonsFails = false } = {}) {
  vi.stubGlobal('fetch', async (input) => {
    const url = String(input);
    if (url.endsWith('/index.html')) return new Response(INDEX, { status: 200 });
    if (url.startsWith('https://commons.wikimedia.org/')) {
      if (commonsFails) throw new Error('timeout');
      return Response.json({ query: { pages: { 1: { imageinfo: [{ thumburl: image }] } } } });
    }
    throw new Error('kutilmagan so‘rov: ' + url);
  });
}

afterEach(() => vi.unstubAllGlobals());

describe('Open Graph middleware', () => {
  it('?place= bo‘lmasa — hech narsa qilmaydi', async () => {
    mockFetch();
    expect(await middleware(new Request('https://fly-tale.vercel.app/'))).toBeUndefined();
  });

  it('noma’lum joy — hech narsa qilmaydi', async () => {
    mockFetch();
    expect(await middleware(new Request('https://fly-tale.vercel.app/?place=yoq-joy'))).toBeUndefined();
  });

  it('joy nomi, tavsifi va rasmi meta teglarga yoziladi', async () => {
    mockFetch();
    const res = await middleware(new Request('https://fly-tale.vercel.app/?place=registan', { headers: { 'accept-language': 'uz' } }));
    const html = await res.text();
    expect(html).toContain('<title>Registon maydoni — FlyTale</title>');
    expect(html).toMatch(/<meta property="og:title" content="Registon maydoni — FlyTale" \/>/);
    expect(html).toContain('<meta property="og:image" content="https://upload.wikimedia.org/x/1200px-Registan.jpg" />');
    expect(html).toContain('<meta property="og:url" content="https://fly-tale.vercel.app/?place=registan" />');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
    // Ilova skripti joyida qoladi
    expect(html).toContain('<div id="root"></div>');
  });

  it('ruscha brauzer — ruscha sarlavha', async () => {
    mockFetch();
    const res = await middleware(new Request('https://fly-tale.vercel.app/?place=registan', { headers: { 'accept-language': 'ru-RU,ru' } }));
    expect(await res.text()).toMatch(/<title>[^<]*Регистан[^<]*— FlyTale<\/title>/);
  });

  it('Wikimedia javob bermasa — ikonka rasmi bilan ishlaydi', async () => {
    mockFetch({ commonsFails: true });
    const html = await (await middleware(new Request('https://fly-tale.vercel.app/?place=registan'))).text();
    expect(html).toContain('<meta property="og:image" content="https://fly-tale.vercel.app/icon-512.png" />');
    expect(html).toContain('<meta name="twitter:card" content="summary" />');
  });

  it('index.html o‘rniga boshqa sahifa qaytsa — tegmaydi', async () => {
    vi.stubGlobal('fetch', async () => new Response('<html><body>Login</body></html>', { status: 200 }));
    expect(await middleware(new Request('https://fly-tale.vercel.app/?place=registan'))).toBeUndefined();
  });

  it('places.json da yo‘q joy Supabase’dan olinadi', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://db.example');
    vi.stubEnv('VITE_SUPABASE_KEY', 'sb_publishable_test');
    vi.stubGlobal('fetch', async (input) => {
      const u = String(input);
      if (u.endsWith('/index.html')) return new Response(INDEX);
      if (u.startsWith('https://db.example/rest/v1/places')) {
        expect(u).toContain('id=eq.yangi-joy');
        return Response.json([{ data: { id: 'yangi-joy', name: { uz: 'Yangi joy', ru: 'Новое', en: 'New' }, short: { uz: 'Tavsif', ru: 'Описание', en: 'Desc' }, wikimediaQuery: 'x' } }]);
      }
      return Response.json({});
    });
    const html = await (await middleware(new Request('https://fly-tale.vercel.app/?place=yangi-joy'))).text();
    expect(html).toContain('<title>Yangi joy — FlyTale</title>');
    vi.unstubAllEnvs();
  });

  it('matndagi qo‘shtirnoq va < belgilar ekranlanadi', async () => {
    mockFetch();
    const html = await (await middleware(new Request('https://fly-tale.vercel.app/?place=chor-minor&lang=en'))).text();
    const desc = html.match(/<meta property="og:description" content="([^"]*)" \/>/)[1];
    expect(desc).not.toMatch(/[<>]/);
    expect(desc.length).toBeGreaterThan(20);
  });
});
