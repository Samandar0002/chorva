# 🐄 Chorva — ferma boshqaruv tizimi

Sigir, buqa (bo‘rdoqi), buzoq, sut, urug‘lantirish, veterinariya, yem-xashak ombori, ratsion va kirim-chiqimni bitta joyda yuritish uchun tizim. Telefon va kompyuterda ishlaydi, tungi rejim bor.

**Sinab ko‘rish:** https://samandar0002.github.io/chorva/

| Rol | Telefon | Parol |
|---|---|---|
| Ferma egasi | +998 90 123 45 67 | admin123 |
| Veterinar (2 ta fermaga biriktirilgan) | +998 90 765 43 21 | vet123 |
| Xodim | +998 90 999 88 77 | xodim123 |
| Buxgalter | +998 93 555 11 22 | buxgalter123 |

> GitHub Pages versiyasi ma’lumotni **shu brauzerning o‘zida** (IndexedDB) saqlaydi — sinash uchun. Bir nechta odam bir fermada ishlashi uchun backend’ni serverga qo‘ying (pastda).

## Imkoniyatlar

- **Bosh sahifa** — kunlik / haftalik / oylik / yillik: kirim, chiqim, sof foyda, sut, yem sarfi, bosh soni, oldingi davr bilan solishtirish, xarajatlar tarkibi, eslatmalar.
- **AI taxminlar** — ombordagi yem ratsion bo‘yicha necha kunga yetishi, buqa qachon sotuv vazniga yetishi va taxminiy narxi, oy oxirigacha foyda, sut tendensiyasi.
- **Hayvonlar** — rasm yuklash (kamera / galereya, avtomatik siqish), sirg‘a raqami, zoti, onasi/otasi, kelib chiqishi (bozordan olingan sana, vazn, narx), tarix.
- **Bo‘rdoqi buqalar** — yemga kirgan sana va vazn, kunlik o‘sish (ADG), yeyayotgan yemi va narxi, 1 kg o‘sish tannarxi, sotilgan narx va foyda.
- **Sut** — ertalab/kechki sog‘im, tez kiritish, sigir bo‘yicha o‘rtacha, quruq davrga chiqarish.
- **Buzoqlar** — onasi, tug‘ilgan sana va vazn, sut emish davri, yemga o‘tgan sana, vazn o‘zgarishi.
- **Urug‘lantirish** — buqa orqali yoki sun’iy (urug‘ kodi + rasmi), tekshiruv, tug‘ishdan keyin necha kunda qochgani, kutilayotgan tug‘ishlar.
- **Veterinariya** — davolash, emlash, karantin (sut/go‘sht cheklovi), veterinar profili va unga biriktirilgan fermalar.
- **Ombor va ratsion** — silos, somon, yem va boshqalar: kelgan miqdor, narx, qoldiq, qancha kunga yetadi; guruh yoki alohida hayvon ratsioni.
- **Moliya** — barcha kirim-chiqim (sut, sotuv, yem, vet, ish haqi…), avtomatik yozuvlar.
- **Hisobot** — CSV (Excel) yuklab olish, to‘liq zaxira nusxa (JSON) va tiklash.
- **Jamoa va fermalar** — bir nechta ferma, xodimlarga profil ochish, rollar: egasi, veterinar, xodim, buxgalter.

## Tuzilishi

```
frontend/   React 19 + Vite + TypeScript + Tailwind v4 (manba kod)
backend/    Node.js + Express 5 + PostgreSQL (API: /api/v2)
index.html, assets/   GitHub Pages uchun tayyor build (lokal rejim)
render.yaml           Render.com ga bir bosishda joylash
```

## Ishga tushirish

```bash
# 1) Faqat brauzerda (serversiz) sinash
cd frontend && npm install && VITE_LOCAL=1 npm run dev

# 2) Server bilan
cd backend && npm install
cp env.example .env          # DATABASE_URL va JWT_SECRET ni yozing
npm run dev                 # http://localhost:4000 , jadval o‘zi yaratiladi
cd ../frontend && npm install && npm run dev   # http://localhost:5173 (/api → 4000)
```

## Internetga bepul joylash (ko‘p foydalanuvchi)

1. **Neon.tech** (yoki Supabase) da bepul PostgreSQL oching, ulanish manzilini nusxalang.
2. **Render.com** → New → Blueprint → shu repozitoriyni tanlang (`render.yaml` o‘zi o‘qiladi).
3. `DATABASE_URL` ni kiriting. Tayyor: sayt va API bitta manzilda (`https://chorva.onrender.com`).

## API qisqacha

| Metod | Yo‘l | Tavsif |
|---|---|---|
| POST | `/api/v2/auth/register` · `/auth/login` | Ro‘yxatdan o‘tish / kirish (JWT) |
| GET/PUT | `/api/v2/auth/me` · `/auth/profile` · `/auth/password` | Profil |
| POST/PUT | `/api/v2/farms` · `/farms/:id` | Ferma ochish / tahrirlash |
| GET/POST/PUT/DELETE | `/api/v2/farms/:id/members[/:userId]` | Jamoa |
| GET | `/api/v2/farms/:id/records` | Fermaning barcha ma’lumoti |
| PUT/DELETE | `/api/v2/farms/:id/records/:collection/:recordId` | Yozuvni saqlash / o‘chirish |
| POST | `/api/v2/farms/:id/records/:collection` | Ko‘p yozuvni birdan saqlash |

Rollar huquqi server tomonda ham tekshiriladi (veterinar va xodim moliyani ko‘rmaydi va h.k.).
