# Chorva — ferma boshqaruvi (frontend)

Chorvachilik fermalari uchun boshqaruv paneli. Sigir/buqa/buzoqlarni, urug‘lantirish va tug‘ish jarayonini, sut sog‘imi/quruq davrni, ratsion va AI ozuqa tavsiyalarini kuzatish uchun mo‘ljallangan.

Bu — **faqat frontend** qismi. Hozircha barcha ma’lumotlar `src/data/mockAnimals.ts` faylida namuna (mock) tarzida saqlangan. Node.js backend tayyor bo‘lgach, shu joyni real API so‘rovlariga almashtirish kifoya.

## Texnologiyalar

- **React 19 + TypeScript** — Vite orqali
- **Tailwind CSS v4** — `src/index.css` ichidagi `@theme` bloki loyihaning rang/shrift tokenlarini belgilaydi
- **react-router-dom** — sahifalar orasida navigatsiya
- **recharts** — vazn dinamikasi grafiklari
- **lucide-react** — interfeys ikonkalari

## Ishga tushirish

```bash
npm install
npm run dev
```

Brauzerda `http://localhost:5173` manzilini oching.

Production build uchun:

```bash
npm run build   # dist/ papkasida tayyor bo'ladi
npm run preview # tayyor buildni lokal ko'rish
```

## Loyiha tuzilmasi

```
src/
  types/animal.ts        — barcha TypeScript tiplari (Animal, BreedingRecord, FeedRation ...)
  data/mockAnimals.ts    — namuna ma'lumotlar (backend ulanganda API bilan almashtiriladi)
  context/RoleContext.tsx — rol simulyatsiyasi (admin / xodim / veterinar)
  components/
    icons/     — sigir/buqa/buzoq uchun maxsus SVG siluetlar
    ui/        — EarTag, StatusBadge kabi kichik elementlar
    layout/    — Sidebar, mobil tab-bar, yuqori panel
    dashboard/ — bosh sahifa vidjetlari
    animals/   — hayvonlar ro'yxati kartasi
    detail/    — hayvon tafsilotlari bo'limlari (urug'lantirish, ratsion, AI, veterinar tarixi)
  pages/       — 5 ta asosiy sahifa (Dashboard, Animals, AnimalDetail, Breeding, Feed)
```

## Rollar (demo rejimi)

Hozircha login/parol yo‘q — yuqori panelda rolni qo‘lda almashtirib, har bir rol interfeysni qanday ko‘rishini sinab ko‘rish mumkin:

- **Ferma admini** — hammasini ko‘radi va boshqaradi
- **Veterinar** — urug‘lantirish, bo‘g‘ozlik va veterinar tarixiga to‘liq kirish huquqiga ega
- **Xodim** — faqat asosiy ma’lumot va ratsionni ko‘radi; tibbiy/urug‘lantirish tarixi berkitilgan

Backend ulanganda bu yerdagi mantiq real autentifikatsiya va ruxsatlar tizimiga almashtiriladi (`RoleContext.tsx` shu joyni ko‘rsatadi).

## Keyingi qadam — backend

`src/data/mockAnimals.ts` dagi ma’lumotlar tuzilishi (`src/types/animal.ts`) Node.js API javoblari uchun asos sifatida ishlatilishi mumkin. Taklif etilgan asosiy endpointlar:

- `GET /api/animals` — hayvonlar ro‘yxati (filtrlar bilan)
- `GET /api/animals/:id` — bitta hayvon tafsilotlari
- `POST /api/animals/:id/breeding` — urug‘lantirish yozuvi qo‘shish
- `POST /api/animals/:id/vet-notes` — veterinar yozuvi qo‘shish
- `GET /api/alerts` — faol eslatmalar
- `POST /api/auth/login` — rol asosidagi autentifikatsiya
