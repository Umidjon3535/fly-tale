# FlyTale admin panelidan foydalanish

Admin panel: **https://fly-tale.vercel.app/admin**

## Birinchi marta (bir martalik sozlash)

1. **Hisob yarating.** [Supabase → flytale → Authentication → Users](https://supabase.com/dashboard/project/hkposwbckhfenpozwgxt/auth/users)
   → **Add user → Create new user** → email va parol → **Auto Confirm User** belgilansin → **Create user**.
2. **Kiring.** `/admin` sahifasida shu email va parol bilan kiring. «… hali admin emas» degan ekran chiqadi.
3. **O'zingizni admin qiling.** Ekrandagi **«SQL'ni nusxalash»** tugmasini bosing, **«Supabase SQL muharririni oching»**
   havolasiga o'ting, nusxani qo'yib **Run** bosing. Keyin admin panelda **«Qayta tekshirish»**.
4. **Joylarni bazaga ko'chiring.** «Joylar» bo'limida **«places.json dan import»** tugmasini bir marta bosing.

> Boshqa odamni admin qilish: u ham 1–2-qadamlarni bajaradi va ekrandagi SQL'ni sizga yuboradi — siz uni SQL muharririda ishga tushirasiz.

## Kundalik ish

- **Yangi joy:** «+ Yangi joy». Nomi, shahri, davri, qisqa tavsif, tarix va faktlar — 3 tilda. Koordinatani Google Maps'dan
  oling (joyga o'ng tugma → koordinata ustiga bosish nusxalaydi). Saqlashdan oldin forma xatolarni ko'rsatadi.
- **Aniqlik qoidasi:** ishonchingiz komil bo'lmagan ish vaqti va narxni yozmang — «Ish vaqti» / «Kirish narxi» belgisini
  qo'ymasangiz, saytda «Tekshirish kerak» chiqadi.
- **Yashirish:** «Saytda ko'rsatish» belgisini olib tashlang — joy saytdan yo'qoladi, lekin bazada qoladi.
- **Hamkor turoperator:** «Hamkorlar» → «+ Yangi hamkor». Yo'nalishlar — mamlakat kodlari (`TR, AE`), hammasi uchun `*`.
  «Tekshirilgan» belgisini faqat shartnoma bo'lsa qo'ying.
- O'zgarishlar saytda darhol ko'rinadi (sahifani yangilash kifoya) — qayta deploy kerak emas.

## Xavfsizlik

- Yozish huquqi faqat `admins` jadvalidagilarda — bu bazaning o'zida (RLS) tekshiriladi.
- Tavsiya: Supabase → **Authentication → Sign In / Providers** da yangi ro'yxatdan o'tishni o'chirib qo'ying.
- Parolni hech kimga bermang; Supabase'ning `service_role` (maxfiy) kalitini hech qachon kodga yozmang.

## Analytics

Vercel → **fly-tale → Analytics → Enable** (bir marta). Kod allaqachon ulangan.
