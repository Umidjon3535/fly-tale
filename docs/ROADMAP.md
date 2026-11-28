# FlyTale — rivojlantirish rejasi (modullar)

Har bir modul alohida, mustaqil yetkaziladi. Holat: ✅ tayyor · 🚧 jarayonda · ⏳ navbatda.

| # | Modul | Nima qilinadi | Holat |
| --- | --- | --- | --- |
| 1 | **Narx modeli 2.0** | Aviachipta — yo'nalishlar jadvali (TAS dan), mavsum va bron muddati koeffitsienti; mehmonxona xona bo'yicha (2 kishiga 1 xona); ovqat va mahalliy transport mamlakat bo'yicha; viza to'lovi, sug'urta, transfer, kirish chiptalari; CBU'dan jonli USD → so'm kursi | ✅ |
| 2 | **Byudjet bo'yicha qidiruv** | "Yonimda X so'm bor" → qaysi joylarga, necha kechaga, qaysi uslubda borish mumkinligi; globusda faqat mos joylarni ko'rsatish | ✅ |
| 3 | **Ma'lumotni boyitish** | +7 joy: Kalta Minor, Sitorai Mohi-Xosa, Fayoztepa (Termiz), Ayozqal'a, Yazd, Tabriz bozori, Akko; Marko Polo marshruti. Qolgani: tasdiqlangan ish vaqti va narxlar, `partners.json` (real hamkorlar kerak) | 🚧 |
| 4 | **Tarixiy vaqt chizig'i** | Pastki slayder: davr tanlanganda globusda faqat o'sha davr joylari; `Place.years` maydoni, «Tarix» paneli | ✅ |
| 5 | **Tarixiy marshrutlar** | Buyuk Ipak yo'li, Amir Temur merosi, O'zbekiston durdonalari, Qadimgi dunyo, Yangi 7 mo'jiza — globusda yoy, ketma-ket uchish. Marko Polo marshruti 3-modulda (Yazd, Kerman, Pekin kabi bekatlar qo'shilgach) | ✅ |
| 6 | **O'yin va shaxsiy** | "Bu qaysi joy?" viktorinasi; "Men borganman" belgisi (globusda ✓), sayohat pasporti, muhrlar va nishonlar | ✅ |
| 7 | **Jonli ma'lumot va gid** | Ob-havo va mahalliy vaqt (Open-Meteo); audio gid rejimi (marshrut va tarixiy sayohatlarda) | ✅ |
| 8 | **Texnik sifat** | Vitest testlari (geo, tripCost, budget, filters); Supabase + admin panel; har joy uchun Open Graph; Vercel Analytics | 🚧 testlar ✅, Open Graph ✅ (`middleware.js`); Supabase va analitika — navbatda |

## 1-modul: narx qanday hisoblanadi

Barcha koeffitsientlar `src/data/travel.json` ichida — kod o'zgartirmasdan yangilanadi.

```
Aviachipta (1 kishi, borib-kelish) = fares[aeroport] (yoki masofa modeli)
                                     × mavsum[oy] × bron muddati koeffitsienti
                                     + ichki reys ulushi (jo'nash TAS bo'lmasa va to'g'ridan-to'g'ri reys yo'q bo'lsa)
Mehmonxona  = ceil(kishilar / 2) xona × tunlar × hotel[uslub] × mavsum
Ovqat + mahalliy transport = kishilar × (tunlar + 1) × (food[uslub] + local)
Transfer    = ceil(kishilar / 4) mashina × 2 tomon × transfer[costLevel]
Viza        = visaFee × kishilar (ma'lum bo'lsa)
Sug'urta    = kishilar × kunlar × insurance[uslub] (xorij uchun)
Kirish chiptalari = entry[turkum][costLevel] × kishilar (taxminan)
Kutilmagan  = jami × contingency
```

Narxlar **taxminiy**. `lastReviewed` sanasini va `fares` jadvalini muntazam yangilang.

## 4–5-modullar: «Tarix» paneli

- **Vaqt chizig'i.** Har bir joyda `years: [boshlanish, tugash]` bor (manfiy — miloddan avvalgi, `null` tugash — hozirgacha,
  tabiat obyektlari uchun `years: null`). Joy tanlangan oraliq bilan **kesishsa** ko'rinadi. Slayder chiziqli emas
  (`src/lib/timeline.ts`, `STOPS`): qadimgi ming yilliklar siqilgan, so'nggi asrlar kengroq.
- **Tarixiy marshrutlar** — `src/data/journeys.json`. Yangi marshrut: `id`, 3 tilda `name` / `era` / `description`,
  `color` va `stops` (places.json dagi `id` lar). `npm run validate:data` bekatlar mavjudligini tekshiradi.

## 6–7-modullar

- **Pasport** (pastki menyu): joy panelidagi «Men borganman» → muhr; statistika (joylar, mamlakatlar, qit'alar, UNESCO,
  masofa), nishonlar (`src/lib/passport.ts`) — har bir tarixiy marshrut uchun ham. Ma'lumot faqat brauzerda (`localStorage`).
- **Viktorina** «Bu qaysi joy?» — 10 savol, Wikimedia rasmi (muallif va litsenziya ko'rsatiladi), 4 variant;
  2 ta noto'g'ri variant iloji bo'lsa o'sha qit'adan. Rasm topilmasa — matnli ishora.
- **Ob-havo va mahalliy vaqt** — joy panelida, Open-Meteo (kalitsiz), 30 daqiqa keshlanadi.
- **Audio gid** — marshrut yoki tarixiy sayohatda yoqilsa, har bir qo'nishda joy tavsifi o'qiladi va o'qib bo'lingach keyingi joyga uchiladi.
- Pastki menyu: «Ko'rinish» va «Yordam» → bitta **«Sozlamalar»**.

## 8-modul: Open Graph (`middleware.js`)

`?place=<id>` havolasi ochilganda (Telegram, Facebook, WhatsApp oldindan ko'rish) Vercel Routing Middleware
`index.html` ni olib, `<title>`, `description`, `og:*` va `twitter:card` ni joy nomi, qisqa tavsifi va Wikimedia rasmi
bilan almashtiradi. Til: `?lang=` yoki brauzerning `Accept-Language`. Wikimedia 1,5 soniyada javob bermasa — ikonka.
`?place=` bo'lmagan so'rovlarga tegmaydi. Middleware Node'da bundlersiz ishlaydi, shuning uchun JSON importida
`with { type: 'json' }` majburiy. Testlar: `middleware.test.js`.
