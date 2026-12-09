import type { Animal, AnimalType, Breeding, FarmData, Feed, FeedPurchase, HealthRec, MilkRec, Ration, Transaction } from './types'
import { DEFAULT_SETTINGS } from './types'
import { addDays, todayISO, uid } from './format'
import { emptyFarmData } from './backend'
import { autoTxFor } from './autotx'
import { usageOn } from './calc'

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

/** Realistic demo data for one farm, dated relative to today. */
export function generateDemo(seed = 7, size: 'full' | 'small' = 'full'): FarmData {
  const r = rng(seed)
  const T = todayISO()
  const d = (n: number) => addDays(T, n)
  const between = (a: number, b: number) => a + r() * (b - a)
  const data = emptyFarmData()
  data.settings.push({ ...DEFAULT_SETTINGS })

  const feed = (name: string, category: Feed['category'], minDays = 10): Feed => ({ id: uid(), name, category, unit: 'kg', minDays })
  const silos = feed('Makkajo‘xori silosi', 'silos', 14)
  const somon = feed('Bug‘doy somoni', 'somon')
  const beda = feed('Beda pichani', 'pichan')
  const komb = feed('Kombikorm', 'kombikorm', 7)
  const kepak = feed('Kepak', 'kepak')
  const kunjara = feed('Paxta kunjarasi', 'shrot')
  const tuz = feed('Tuz va mineral premiks', 'mineral', 20)
  data.feeds.push(silos, somon, beda, komb, kepak, kunjara, tuz)
  const PRICE: Record<string, number> = { [silos.id]: 1100, [somon.id]: 1400, [beda.id]: 2600, [komb.id]: 4900, [kepak.id]: 3200, [kunjara.id]: 5400, [tuz.id]: 3500 }

  const rStart = d(-200)
  const ration = (name: string, scope: AnimalType, items: [Feed, number][], start = rStart): Ration => ({
    id: uid(),
    name,
    scope,
    startDate: start,
    items: items.map(([f, kg]) => ({ feedId: f.id, kg })),
  })
  data.rations.push(
    ration('Sog‘in sigirlar', 'cow', [[silos, 20], [beda, 6], [komb, 4], [kunjara, 1.5], [tuz, 0.15]]),
    ration('G‘unajinlar', 'heifer', [[silos, 10], [somon, 4], [beda, 3], [komb, 1.5], [tuz, 0.1]]),
    ration('Bo‘rdoqi buqalar', 'bull', [[silos, 14], [somon, 3], [komb, 5], [kepak, 2], [tuz, 0.1]]),
    ration('Buzoqlar (yemga o‘tgan)', 'calf', [[beda, 1.2], [komb, 1.2], [tuz, 0.03]]),
  )

  const animals: Animal[] = []
  const A = (p: Partial<Animal> & Pick<Animal, 'tagNo' | 'type' | 'sex' | 'breed'>): Animal => {
    const a: Animal = { id: uid(), status: 'active', health: 'healthy', origin: 'born', createdAt: new Date().toISOString(), ...p }
    animals.push(a)
    return a
  }

  const cowsDef: [string, string, string, number, boolean][] = [
    ['UZ-0412', 'Malla', 'Golshtin (qora-ola)', -2090, true],
    ['UZ-0388', 'Oysha', 'Shvits', -2350, true],
    ['UZ-0455', 'Gulnor', 'Golshtin (qora-ola)', -1600, true],
    ['UZ-0471', 'Zebo', 'Simmental', -1450, true],
    ['UZ-0502', 'Lola', 'Golshtin (qora-ola)', -1250, true],
    ['UZ-0519', 'Qoraqosh', 'Shvits', -1900, false],
  ]
  const nCows = size === 'small' ? 3 : cowsDef.length
  const cows = cowsDef.slice(0, nCows).map(([tagNo, name, breed, b, lact], i) =>
    A({
      tagNo,
      name,
      breed,
      type: 'cow',
      sex: 'F',
      birthDate: d(b),
      group: i < 3 ? '1-sex' : '2-sex',
      lactating: lact,
      origin: i === 3 ? 'bought' : 'born',
      purchaseDate: i === 3 ? d(-420) : undefined,
      purchasePrice: i === 3 ? 21_500_000 : undefined,
      purchaseWeight: i === 3 ? 480 : undefined,
      seller: i === 3 ? 'Kattaqo‘rg‘on mol bozori' : undefined,
    }),
  )
  if (cows[2]) cows[2].health = 'observation'

  const breedingBull = size === 'full'
    ? A({ tagNo: 'UZ-0201', name: 'Bahodir', type: 'bull', sex: 'M', breed: 'Golshtin (naslli)', birthDate: d(-1300), group: 'Naslli buqa', origin: 'bought', purchaseDate: d(-600), purchasePrice: 32_000_000, purchaseWeight: 690, seller: 'Naslchilik xo‘jaligi' })
    : undefined

  const heifers = (size === 'full' ? [['UZ-0611', 'Nilufar', -520], ['UZ-0618', 'Sadaf', -470]] : [['UZ-0611', 'Nilufar', -520]]).map(([t, n, b]) =>
    A({ tagNo: t as string, name: n as string, type: 'heifer', sex: 'F', breed: 'Golshtin (qora-ola)', birthDate: d(b as number), group: 'G‘unajinlar', motherId: cows[0]?.id }),
  )

  const bullsDef: [string, string, number, number, number, number][] = [
    ['UZ-0702', 'Polvon', -150, 310, 1.15, 13_900_000],
    ['UZ-0703', 'Qoplon', -150, 295, 1.05, 13_300_000],
    ['UZ-0708', 'Bo‘ron', -110, 340, 1.22, 15_200_000],
    ['UZ-0712', 'Arslon', -80, 280, 0.62, 12_600_000],
    ['UZ-0715', 'Shamol', -45, 360, 1.1, 16_000_000],
  ]
  const bulls = bullsDef.slice(0, size === 'small' ? 2 : 5).map(([t, n, start, w, g, price]) => {
    const a = A({ tagNo: t, name: n, type: 'bull', sex: 'M', breed: ['Santa-Gertruda', 'Qozoq oqbosh', 'Golshtin', 'Simmental'][Math.floor(r() * 4)], birthDate: d(start - 420), group: 'Bo‘rdoqi', origin: 'bought', purchaseDate: d(start), purchasePrice: price, purchaseWeight: w, seller: ['Kattaqo‘rg‘on mol bozori', 'Jomboy mol bozori', 'Tayloq bozori'][Math.floor(r() * 3)], fatteningStart: d(start) })
    ;(a as Animal & { _g?: number })._g = g
    return a
  })
  if (bulls[3]) bulls[3].health = 'treatment'

  const sold: Animal[] = []
  if (size === 'full') {
    for (const [t, n, start, end, w0, w1, buy, sell] of [
      ['UZ-0690', 'Yo‘lbars', -330, -40, 300, 545, 13_500_000, 26_200_000],
      ['UZ-0694', 'Jasur', -300, -12, 320, 560, 14_100_000, 27_300_000],
    ] as [string, string, number, number, number, number, number, number][]) {
      const a = A({ tagNo: t, name: n, type: 'bull', sex: 'M', breed: 'Santa-Gertruda', birthDate: d(start - 400), group: 'Bo‘rdoqi', origin: 'bought', purchaseDate: d(start), purchasePrice: buy, purchaseWeight: w0, fatteningStart: d(start), status: 'sold', exitDate: d(end), salePrice: sell, saleWeight: w1, buyer: 'Samarqand go‘sht kombinati', seller: 'Jomboy mol bozori' })
      sold.push(a)
      const steps = Math.floor((end - start) / 14)
      for (let i = 1; i <= steps; i++) data.weights.push({ id: uid(), animalId: a.id, date: d(start + i * 14), kg: Math.round(w0 + ((w1 - w0) * i) / steps + between(-3, 3)) })
    }
  }

  const calves: Animal[] = []
  const calfDef: [number, string, 'F' | 'M', number, boolean][] = [
    [0, 'UZ-0801', 'F', -110, true],
    [1, 'UZ-0802', 'M', -64, false],
    [3, 'UZ-0805', 'F', -22, false],
  ]
  for (const [mi, t, sex, b, fed] of calfDef.slice(0, size === 'small' ? 1 : 3)) {
    const mother = cows[mi]
    if (!mother) continue
    const c = A({
      tagNo: t,
      type: 'calf',
      sex,
      breed: mother.breed,
      birthDate: d(b),
      motherId: mother.id,
      birthWeight: sex === 'M' ? 38 : 34,
      group: 'Buzoqxona',
      fatherInfo: breedingBull ? `${breedingBull.name} (${breedingBull.tagNo})` : 'Sun’iy urug‘',
      milkFeedingEnd: fed ? d(b + 70) : undefined,
      feedStartDate: fed ? d(b + 45) : undefined,
    })
    calves.push(c)
    data.breedings.push({
      id: uid(),
      animalId: mother.id,
      date: d(b - 283),
      method: mi === 1 ? 'natural' : 'ai',
      bullId: mi === 1 ? breedingBull?.id : undefined,
      bullName: mi === 1 ? breedingBull?.name : undefined,
      semenCode: mi === 1 ? undefined : `HOL-${Math.floor(between(10000, 99999))}`,
      semenBreed: mi === 1 ? undefined : 'Golshtin (Kanada)',
      technician: mi === 1 ? undefined : 'Ilhom Rajabov',
      cost: mi === 1 ? undefined : 180_000,
      checkDate: d(b - 248),
      result: 'pregnant',
      calvingDate: d(b),
      calfId: c.id,
    })
  }

  // Current reproduction situations
  const br = (cow: Animal | undefined, p: Partial<Breeding>) => {
    if (!cow) return
    data.breedings.push({ id: uid(), animalId: cow.id, date: d(-30), method: 'ai', result: 'pending', ...p })
  }
  br(cows[0], { date: d(-50), semenCode: 'HOL-48213', semenBreed: 'Golshtin (Kanada)', technician: 'Ilhom Rajabov', cost: 180_000, result: 'pregnant', checkDate: d(-14) })
  br(cows[1], { date: d(-31), semenCode: 'BSW-11876', semenBreed: 'Shvits (Avstriya)', technician: 'Ilhom Rajabov', cost: 220_000, result: 'pending' })
  br(cows[2], { date: d(-45), method: 'natural', bullId: breedingBull?.id, bullName: breedingBull?.name ?? 'Qo‘shni buqa', result: 'open', checkDate: d(-10), notes: 'Qayta kuyikdi' })
  br(cows[5], { date: d(-271), semenCode: 'BSW-10092', semenBreed: 'Shvits (Avstriya)', technician: 'Ilhom Rajabov', cost: 220_000, result: 'pregnant', checkDate: d(-236) })
  if (heifers[0]) br(heifers[0], { date: d(-20), semenCode: 'HOL-50117', semenBreed: 'Golshtin (Kanada)', technician: 'Ilhom Rajabov', cost: 180_000, result: 'pending' })
  if (cows[5]) cows[5].dryOffDate = d(-55)

  data.animals.push(...animals)

  // Weights
  const wPush = (a: Animal, from: number, w0: number, g: number, step: number) => {
    for (let t = from + step; t <= 0; t += step) data.weights.push({ id: uid(), animalId: a.id, date: d(Math.min(t, -1)), kg: Math.round((w0 + g * (t - from) + between(-4, 4)) * 10) / 10 })
  }
  for (const b of bulls) wPush(b, Number(bullsDef.find((x) => x[0] === b.tagNo)![2]), b.purchaseWeight!, (b as Animal & { _g: number })._g, 14)
  for (const b of bulls) delete (b as Animal & { _g?: number })._g
  for (const c of cows) wPush(c, -180, between(470, 560), between(-0.05, 0.12), 30)
  for (const h of heifers) wPush(h, -180, 230, 0.72, 30)
  for (const c of calves) wPush(c, Number(calfDef.find((x) => x[1] === c.tagNo)![3]), c.birthWeight!, c.sex === 'M' ? 0.82 : 0.74, 14)
  if (breedingBull) wPush(breedingBull, -180, 790, 0.05, 30)

  // Milk: lactation curve per cow
  const milk: MilkRec[] = []
  cows.forEach((c, i) => {
    if (!c.lactating) return
    const peak = [24, 21, 17, 19, 22][i] ?? 18
    for (let t = -120; t <= 0; t++) {
      const day = d(t)
      const dim = t + 160 + i * 25
      const curve = peak * (1 - Math.max(0, dim - 60) / 420) * (dim < 60 ? 0.85 + dim / 400 : 1)
      const total = Math.max(4, curve + between(-1.4, 1.4) - (i === 2 && t > -12 ? 3 : 0))
      milk.push({ id: uid(), animalId: c.id, date: day, morning: Math.round(total * 0.55 * 10) / 10, evening: Math.round(total * 0.45 * 10) / 10 })
    }
  })
  data.milk.push(...milk)

  // Health
  const H = (a: Animal | undefined, p: Partial<HealthRec> & Pick<HealthRec, 'type' | 'title'>) => {
    if (!a) return
    data.health.push({ id: uid(), animalId: a.id, date: d(-10), vetName: 'Dilshod Normatov', ...p })
  }
  for (const a of animals.filter((x) => x.status === 'active' && x.type !== 'calf')) {
    H(a, { type: 'vaccine', title: 'Oqsil (yashchur) emlash', drug: 'Oqsil vaksinasi', dose: '2 ml', date: d(-176), cost: 15_000, nextDate: d(4) })
  }
  for (const a of animals.filter((x) => x.status === 'active').slice(0, 9)) {
    H(a, { type: 'deworm', title: 'Gijjaga qarshi ishlov', drug: 'Albendazol', dose: '10 ml', date: d(-64), cost: 12_000, nextDate: d(26) })
  }
  H(cows[2], { type: 'treatment', title: 'Subklinik mastit', drug: 'Mastiet Forte (yelin ichiga)', dose: '1 shprits × 3 kun', date: d(-6), cost: 145_000, withdrawalUntil: d(3), nextDate: d(1), notes: 'Orqa chap chorak. Sut alohida sog‘iladi.' })
  H(bulls[3], { type: 'treatment', title: 'Oyoq tuyog‘i yallig‘lanishi', drug: 'Oksitetratsiklin 20%', dose: '15 ml m/i', date: d(-3), cost: 95_000, nextDate: d(2) })
  H(cows[0], { type: 'checkup', title: 'Bo‘g‘ozlik tekshiruvi (UTT)', date: d(-14), cost: 60_000, notes: 'Bo‘g‘oz, 36 kun' })
  H(calves[1], { type: 'vaccine', title: 'Buzoqlar diareyasiga qarshi emlash', drug: 'Rotavec Corona', dose: '2 ml', date: d(-40), cost: 38_000 })

  // Feed purchases: cover consumption, leave kombikorm low
  data.feedPurchases = []
  const feedsToBuy = [silos, somon, beda, komb, kepak, kunjara, tuz]
  const usageCache = new Map<number, Map<string, number>>()
  const use = (t: number) => {
    if (!usageCache.has(t)) usageCache.set(t, usageOn(data, d(t)))
    return usageCache.get(t)!
  }
  for (const f of feedsToBuy) {
    let t = -200
    const every = f.id === silos.id ? 45 : f.id === tuz.id ? 90 : 30
    while (t <= -2) {
      let need = 0
      for (let k = t; k < t + every; k++) need += use(Math.min(k, 0)).get(f.id) ?? 0
      if (need <= 0) break
      let factor = between(1.05, 1.25)
      if (f.id === komb.id && t + every > 0) factor = 0.55
      const qty = Math.round((need * factor) / 50) * 50
      const price = Math.round(PRICE[f.id] * between(0.95, 1.08) / 10) * 10
      data.feedPurchases.push({ id: uid(), feedId: f.id, date: d(t), qtyKg: qty, pricePerKg: price, supplier: ['Ulug‘bek agro', 'Tayloq don', 'Oqdaryo yem zavodi', 'Fermer Rustam aka'][Math.floor(r() * 4)] })
      t += every
    }
  }

  // Transactions: auto + regular costs + milk sales
  const tx: Transaction[] = []
  for (const p of data.feedPurchases) tx.push(...autoTxFor(data, 'feedPurchases', p as FeedPurchase))
  for (const a of data.animals) tx.push(...autoTxFor(data, 'animals', a))
  for (const h of data.health) tx.push(...autoTxFor(data, 'health', h))
  for (const b of data.breedings) tx.push(...autoTxFor(data, 'breedings', b))
  for (let m = -6; m <= 0; m++) {
    const base = new Date()
    const first = new Date(base.getFullYear(), base.getMonth() + m, 1)
    const iso = (day: number) => {
      const x = new Date(first.getFullYear(), first.getMonth(), day)
      const s = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
      return s <= T ? s : undefined
    }
    const sal = iso(5)
    if (sal) tx.push({ id: uid(), date: sal, kind: 'expense', category: 'Ish haqi', amount: size === 'full' ? 7_000_000 : 3_500_000, note: 'Xodimlar oylik maoshi' })
    const el = iso(12)
    if (el) tx.push({ id: uid(), date: el, kind: 'expense', category: 'Elektr, suv, gaz', amount: Math.round(between(520_000, 760_000) / 1000) * 1000, note: 'Elektr va suv' })
    const fuel = iso(18)
    if (fuel) tx.push({ id: uid(), date: fuel, kind: 'expense', category: 'Yoqilg‘i', amount: Math.round(between(700_000, 1_100_000) / 1000) * 1000, note: 'Traktor uchun dizel' })
    const manure = iso(25)
    if (manure && m % 2 === 0) tx.push({ id: uid(), date: manure, kind: 'income', category: 'Go‘ng sotish', amount: 1_200_000, note: '2 traktor go‘ng' })
  }
  // weekly milk sales from recorded milk
  for (let t = -119; t <= 0; t += 7) {
    const from = d(t)
    const to = d(Math.min(0, t + 6))
    const liters = milk.filter((m) => m.date >= from && m.date <= to).reduce((s, m) => s + (m.morning ?? 0) + (m.evening ?? 0), 0)
    const sellL = Math.round(liters * 0.92)
    if (sellL > 0) tx.push({ id: uid(), date: to, kind: 'income', category: 'Sut sotish', amount: sellL * DEFAULT_SETTINGS.milkPrice, liters: sellL, note: `${sellL} litr — "Musaffo sut" qabul punkti` })
  }
  tx.push({ id: uid(), date: d(-70), kind: 'expense', category: 'Ta’mir va jihoz', amount: 2_400_000, note: 'Sog‘ish apparati ta’miri' })
  data.transactions.push(...tx)

  return data
}

export const DEMO_ACCOUNTS = [
  { label: 'Ferma egasi', phone: '+998901234567', password: 'admin123' },
  { label: 'Veterinar', phone: '+998907654321', password: 'vet123' },
  { label: 'Xodim', phone: '+998909998877', password: 'xodim123' },
  { label: 'Buxgalter', phone: '+998935551122', password: 'buxgalter123' },
]
