import type { Animal, AnimalType, Breeding, FarmData, Feed, Ration, Settings, Transaction, WeightRec } from './types'
import { DEFAULT_SETTINGS } from './types'
import { addDays, daysBetween, parseISO, toISO, todayISO, sum, MONTHS_SHORT, WEEKDAYS_SHORT, fmtDate, fmtMoneyShort } from './format'

export type Period = 'day' | 'week' | 'month' | 'year'

export const PERIOD_LABEL: Record<Period, string> = { day: 'Kun', week: 'Hafta', month: 'Oy', year: 'Yil' }

export interface Range {
  from: string
  to: string
  label: string
  buckets: { key: string; label: string; from: string; to: string }[]
}

export function settingsOf(d: FarmData): Settings {
  return { ...DEFAULT_SETTINGS, ...(d.settings[0] ?? {}) }
}

export function periodRange(period: Period, anchor: string): Range {
  const a = parseISO(anchor)
  if (period === 'day') {
    return { from: anchor, to: anchor, label: anchor, buckets: [{ key: anchor, label: String(a.getDate()), from: anchor, to: anchor }] }
  }
  if (period === 'week') {
    const dow = (a.getDay() + 6) % 7
    const from = addDays(anchor, -dow)
    const to = addDays(from, 6)
    const buckets = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(from, i)
      return { key: d, label: WEEKDAYS_SHORT[parseISO(d).getDay()], from: d, to: d }
    })
    return { from, to, label: `${from} — ${to}`, buckets }
  }
  if (period === 'month') {
    const from = toISO(new Date(a.getFullYear(), a.getMonth(), 1))
    const to = toISO(new Date(a.getFullYear(), a.getMonth() + 1, 0))
    const n = daysBetween(from, to) + 1
    const buckets = Array.from({ length: n }, (_, i) => {
      const d = addDays(from, i)
      return { key: d, label: String(i + 1), from: d, to: d }
    })
    return { from, to, label: from.slice(0, 7), buckets }
  }
  const from = `${a.getFullYear()}-01-01`
  const to = `${a.getFullYear()}-12-31`
  const buckets = Array.from({ length: 12 }, (_, i) => {
    const f = toISO(new Date(a.getFullYear(), i, 1))
    const t = toISO(new Date(a.getFullYear(), i + 1, 0))
    return { key: f.slice(0, 7), label: MONTHS_SHORT[i], from: f, to: t }
  })
  return { from, to, label: String(a.getFullYear()), buckets }
}

export function shiftAnchor(period: Period, anchor: string, dir: 1 | -1): string {
  const a = parseISO(anchor)
  if (period === 'day') return addDays(anchor, dir)
  if (period === 'week') return addDays(anchor, 7 * dir)
  if (period === 'month') return toISO(new Date(a.getFullYear(), a.getMonth() + dir, Math.min(a.getDate(), 28)))
  return toISO(new Date(a.getFullYear() + dir, a.getMonth(), Math.min(a.getDate(), 28)))
}

/** Previous period of the same length; if the current period is still running, only up to the same day. */
export function previousRange(period: Period, anchor: string, today = todayISO()): Range {
  const cur = periodRange(period, anchor)
  const prev = periodRange(period, shiftAnchor(period, anchor, -1))
  if (cur.from <= today && cur.to >= today) {
    const elapsed = daysBetween(cur.from, today)
    const to = addDays(prev.from, elapsed)
    return { ...prev, to: to < prev.to ? to : prev.to }
  }
  return prev
}

export function isFattening(a: Animal): boolean {
  return a.type === 'bull' && (!!a.fatteningStart || a.group === 'Bo‘rdoqi')
}

export const inRange = (date: string, r: { from: string; to: string }) => date >= r.from && date <= r.to

// ---------------------------------------------------------------------------
// Herd
// ---------------------------------------------------------------------------

export function entryDate(a: Animal): string {
  return (a.origin === 'bought' ? a.purchaseDate : a.birthDate) ?? a.createdAt.slice(0, 10)
}

export function isActiveOn(a: Animal, date: string): boolean {
  if (entryDate(a) > date) return false
  if (a.status !== 'active' && a.exitDate && a.exitDate <= date) return false
  return true
}

export const activeAnimals = (d: FarmData) => d.animals.filter((a) => a.status === 'active')

export const TYPE_LABEL: Record<AnimalType, string> = { cow: 'Sigir', heifer: 'G‘unajin', bull: 'Buqa', calf: 'Buzoq' }
export const TYPE_LABEL_PLURAL: Record<AnimalType, string> = { cow: 'Sigirlar', heifer: 'G‘unajinlar', bull: 'Buqalar', calf: 'Buzoqlar' }

export function animalLabel(a?: Animal): string {
  if (!a) return 'Noma’lum'
  return a.name ? `${a.name} · ${a.tagNo}` : a.tagNo
}

export function weightsOf(d: FarmData, animalId: string): WeightRec[] {
  return d.weights.filter((w) => w.animalId === animalId).sort((x, y) => x.date.localeCompare(y.date))
}

export function currentWeight(d: FarmData, a: Animal): number | undefined {
  const w = weightsOf(d, a.id)
  if (w.length) return w[w.length - 1].kg
  return a.purchaseWeight ?? a.birthWeight
}

/** Average daily gain via least-squares over the last `days` days (falls back to all points). */
export function adg(d: FarmData, a: Animal, days = 90): number | undefined {
  const pts = weightsOf(d, a.id).map((w) => ({ t: daysBetween(entryDate(a), w.date), kg: w.kg }))
  if (a.purchaseWeight && a.purchaseDate && !pts.some((p) => p.t === 0)) pts.unshift({ t: 0, kg: a.purchaseWeight })
  if (a.birthWeight && a.birthDate && a.origin === 'born' && !pts.some((p) => p.t === 0)) pts.unshift({ t: 0, kg: a.birthWeight })
  if (pts.length < 2) return undefined
  const lastT = pts[pts.length - 1].t
  let use = pts.filter((p) => p.t >= lastT - days)
  if (use.length < 2) use = pts.slice(-2)
  const n = use.length
  const mt = sum(use.map((p) => p.t)) / n
  const mk = sum(use.map((p) => p.kg)) / n
  const num = sum(use.map((p) => (p.t - mt) * (p.kg - mk)))
  const den = sum(use.map((p) => (p.t - mt) ** 2))
  if (!den) return undefined
  return num / den
}

// ---------------------------------------------------------------------------
// Rations & feed
// ---------------------------------------------------------------------------

export function rationFor(d: FarmData, a: Animal, date: string): Ration | undefined {
  const own = d.rations
    .filter((r) => r.scope === 'animal' && r.animalId === a.id && r.startDate <= date)
    .sort((x, y) => y.startDate.localeCompare(x.startDate))[0]
  if (own) return own
  if (a.type === 'calf' && a.feedStartDate && date < a.feedStartDate) return undefined
  return d.rations
    .filter((r) => r.scope === a.type && r.startDate <= date)
    .sort((x, y) => y.startDate.localeCompare(x.startDate))[0]
}

export function feedPrice(d: FarmData, feedId: string, upTo = todayISO()): number {
  const ps = d.feedPurchases.filter((p) => p.feedId === feedId && p.date <= upTo)
  const q = sum(ps.map((p) => p.qtyKg))
  if (!q) {
    const any = d.feedPurchases.filter((p) => p.feedId === feedId)
    const qa = sum(any.map((p) => p.qtyKg))
    return qa ? sum(any.map((p) => p.qtyKg * p.pricePerKg)) / qa : 0
  }
  return sum(ps.map((p) => p.qtyKg * p.pricePerKg)) / q
}

/** kg of each feed eaten by the whole herd on a given date */
export function usageOn(d: FarmData, date: string): Map<string, number> {
  const m = new Map<string, number>()
  for (const a of d.animals) {
    if (!isActiveOn(a, date)) continue
    const r = rationFor(d, a, date)
    if (!r) continue
    for (const it of r.items) m.set(it.feedId, (m.get(it.feedId) ?? 0) + it.kg)
  }
  return m
}

export function usageBetween(d: FarmData, from: string, to: string): Map<string, number> {
  const out = new Map<string, number>()
  if (to < from) return out
  const n = daysBetween(from, to)
  for (let i = 0; i <= n; i++) {
    const u = usageOn(d, addDays(from, i))
    for (const [k, v] of u) out.set(k, (out.get(k) ?? 0) + v)
  }
  return out
}

export interface FeedStock {
  feed: Feed
  stock: number
  dailyUse: number
  daysLeft: number
  runOutDate?: string
  avgPrice: number
  value: number
  purchased: number
  consumed: number
}

export function feedStocks(d: FarmData, today = todayISO()): FeedStock[] {
  const starts = d.feedPurchases.map((p) => p.date).sort()
  const start = starts[0] ?? today
  const consumed = usageBetween(d, start, addDays(today, -1))
  const todayUse = usageOn(d, today)
  return d.feeds.map((feed) => {
    const purchased = sum(d.feedPurchases.filter((p) => p.feedId === feed.id && p.date <= today).map((p) => p.qtyKg))
    const adj = sum(d.feedAdjusts.filter((p) => p.feedId === feed.id && p.date <= today).map((p) => p.qtyKg))
    const cons = consumed.get(feed.id) ?? 0
    const stock = Math.max(0, purchased + adj - cons)
    const dailyUse = todayUse.get(feed.id) ?? 0
    const daysLeft = dailyUse > 0 ? stock / dailyUse : Infinity
    const avgPrice = feedPrice(d, feed.id, today)
    return {
      feed,
      stock,
      dailyUse,
      daysLeft,
      runOutDate: Number.isFinite(daysLeft) ? addDays(today, Math.floor(daysLeft)) : undefined,
      avgPrice,
      value: stock * avgPrice,
      purchased,
      consumed: cons,
    }
  })
}

export function dailyRationCost(d: FarmData, r?: Ration): number {
  if (!r) return 0
  return sum(r.items.map((it) => it.kg * feedPrice(d, it.feedId)))
}

/** Feed cost of one animal between two dates (inclusive). */
export function feedCostOf(d: FarmData, a: Animal, from: string, to: string): number {
  let total = 0
  const s = from > entryDate(a) ? from : entryDate(a)
  const n = daysBetween(s, to)
  for (let i = 0; i <= n; i++) {
    const day = addDays(s, i)
    if (!isActiveOn(a, day)) continue
    total += dailyRationCost(d, rationFor(d, a, day))
  }
  return total
}

// ---------------------------------------------------------------------------
// Milk
// ---------------------------------------------------------------------------

export const milkTotal = (m: { morning?: number; evening?: number }) => (m.morning ?? 0) + (m.evening ?? 0)

export function milkBetween(d: FarmData, from: string, to: string): number {
  return sum(d.milk.filter((m) => m.date >= from && m.date <= to).map(milkTotal))
}

export function cowMilkAvg(d: FarmData, animalId: string, days: number, today = todayISO()): number {
  const from = addDays(today, -days + 1)
  const recs = d.milk.filter((m) => m.animalId === animalId && m.date >= from && m.date <= today)
  if (!recs.length) return 0
  const byDay = new Map<string, number>()
  for (const r of recs) byDay.set(r.date, (byDay.get(r.date) ?? 0) + milkTotal(r))
  return sum([...byDay.values()]) / byDay.size
}

// ---------------------------------------------------------------------------
// Breeding
// ---------------------------------------------------------------------------

export function breedingsOf(d: FarmData, animalId: string): Breeding[] {
  return d.breedings.filter((b) => b.animalId === animalId).sort((x, y) => x.date.localeCompare(y.date))
}

export function expectedCalving(b: Breeding, s: Settings): string {
  return addDays(b.date, s.gestationDays)
}

export function lastCalving(d: FarmData, animalId: string): string | undefined {
  const fromBreedings = breedingsOf(d, animalId)
    .map((b) => b.calvingDate)
    .filter(Boolean) as string[]
  const fromCalves = d.animals.filter((c) => c.motherId === animalId && c.birthDate).map((c) => c.birthDate!)
  return [...fromBreedings, ...fromCalves].sort().pop()
}

export function reproStatus(d: FarmData, a: Animal): { label: string; tone: Tone; detail?: string } {
  if (a.sex !== 'F' || a.type === 'calf') return { label: '—', tone: 'muted' }
  const s = settingsOf(d)
  const bs = breedingsOf(d, a.id)
  const last = bs[bs.length - 1]
  if (last && !last.calvingDate) {
    if (last.result === 'pregnant') {
      const due = expectedCalving(last, s)
      return { label: 'Bo‘g‘oz', tone: 'info', detail: `tug‘ish: ${due}` }
    }
    if (last.result === 'pending') return { label: 'Urug‘lantirilgan', tone: 'warn', detail: `tekshiruv: ${addDays(last.date, 35)}` }
  }
  if (a.lactating) return { label: 'Sog‘inda', tone: 'ok' }
  return { label: 'Bo‘sh', tone: 'muted' }
}

// ---------------------------------------------------------------------------
// Finance
// ---------------------------------------------------------------------------

export const EXPENSE_CATEGORIES = [
  'Yem-xashak',
  'Mol sotib olish',
  'Veterinariya',
  'Urug‘lantirish',
  'Ish haqi',
  'Elektr, suv, gaz',
  'Yoqilg‘i',
  'Transport',
  'Ta’mir va jihoz',
  'Ijara',
  'Soliq',
  'Boshqa xarajat',
]
export const INCOME_CATEGORIES = ['Sut sotish', 'Mol sotish', 'Go‘sht sotish', 'Go‘ng sotish', 'Subsidiya', 'Boshqa kirim']

export function txIn(d: FarmData, r: { from: string; to: string }): Transaction[] {
  return d.transactions.filter((t) => inRange(t.date, r))
}

export function financeSummary(d: FarmData, r: { from: string; to: string }) {
  const tx = txIn(d, r)
  const income = sum(tx.filter((t) => t.kind === 'income').map((t) => t.amount))
  const expense = sum(tx.filter((t) => t.kind === 'expense').map((t) => t.amount))
  const byCat = (kind: 'income' | 'expense') => {
    const m = new Map<string, number>()
    for (const t of tx.filter((x) => x.kind === kind)) m.set(t.category, (m.get(t.category) ?? 0) + t.amount)
    return [...m.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  }
  return { income, expense, profit: income - expense, expenseByCat: byCat('expense'), incomeByCat: byCat('income'), count: tx.length }
}

// ---------------------------------------------------------------------------
// Alerts & AI forecasts
// ---------------------------------------------------------------------------

export type Tone = 'ok' | 'info' | 'warn' | 'danger' | 'muted'

export interface Alert {
  id: string
  tone: Tone
  title: string
  detail?: string
  animalId?: string
  date?: string
  link?: string
}

export function alerts(d: FarmData, today = todayISO()): Alert[] {
  const s = settingsOf(d)
  const out: Alert[] = []
  const act = activeAnimals(d)
  const byId = new Map(d.animals.map((a) => [a.id, a]))

  for (const a of act) {
    if (a.health === 'sick' || a.health === 'treatment') {
      out.push({ id: `h-${a.id}`, tone: 'danger', title: `${animalLabel(a)} — ${a.health === 'sick' ? 'kasal' : 'davolanmoqda'}`, animalId: a.id, link: `/hayvonlar/${a.id}` })
    }
  }

  for (const b of d.breedings) {
    const a = byId.get(b.animalId)
    if (!a || a.status !== 'active' || b.calvingDate) continue
    const latest = breedingsOf(d, a.id).pop()
    if (latest?.id !== b.id) continue
    if (b.result === 'pregnant') {
      const due = expectedCalving(b, s)
      const left = daysBetween(today, due)
      if (left <= 21 && left >= -7)
        out.push({ id: `c-${b.id}`, tone: left <= 7 ? 'danger' : 'warn', title: `${animalLabel(a)} — tug‘ishiga ${left >= 0 ? `${left} kun qoldi` : `${-left} kun o‘tdi`}`, detail: `Kutilgan sana: ${fmtDate(due)}. Tug‘ish joyini tayyorlang.`, animalId: a.id, date: due, link: `/hayvonlar/${a.id}` })
      const dry = addDays(due, -s.dryPeriodDays)
      if (a.lactating && today >= addDays(dry, -5) && today <= due)
        out.push({ id: `d-${b.id}`, tone: 'info', title: `${animalLabel(a)} — quruq davrga o‘tkazish vaqti`, detail: `Tavsiya: ${fmtDate(dry)} dan sog‘ishni to‘xtatish`, animalId: a.id, date: dry, link: `/hayvonlar/${a.id}` })
    } else if (b.result === 'pending') {
      const check = addDays(b.date, 35)
      if (today >= addDays(check, -3))
        out.push({ id: `p-${b.id}`, tone: 'info', title: `${animalLabel(a)} — bo‘g‘ozlikni tekshirish kerak`, detail: `Urug‘lantirilgan: ${fmtDate(b.date)} (${daysBetween(b.date, today)} kun)`, animalId: a.id, date: check, link: `/hayvonlar/${a.id}` })
      const heat = addDays(b.date, 21)
      if (Math.abs(daysBetween(today, heat)) <= 2)
        out.push({ id: `ht-${b.id}`, tone: 'warn', title: `${animalLabel(a)} — kuyikishni kuzating`, detail: `21-kun: ${fmtDate(heat)}. Kuyiksa, urug‘lantirish natija bermagan.`, animalId: a.id, date: heat, link: `/hayvonlar/${a.id}` })
    } else if (b.result === 'open') {
      out.push({ id: `o-${b.id}`, tone: 'warn', title: `${animalLabel(a)} — bo‘sh, qayta urug‘lantirish kerak`, animalId: a.id, link: `/hayvonlar/${a.id}` })
    }
  }

  for (const h of d.health) {
    if (!h.nextDate || h.resolved) continue
    const a = byId.get(h.animalId)
    if (a && a.status !== 'active') continue
    const left = daysBetween(today, h.nextDate)
    if (left <= 7 && left >= -14)
      out.push({ id: `v-${h.id}`, tone: left < 0 ? 'danger' : 'warn', title: `${h.title} — ${a ? animalLabel(a) : 'poda'}`, detail: left < 0 ? `${-left} kun kechikdi` : left === 0 ? 'bugun' : `${left} kundan keyin (${fmtDate(h.nextDate)})`, animalId: a?.id, date: h.nextDate, link: a ? `/hayvonlar/${a.id}` : '/veterinariya' })
  }

  for (const fs of feedStocks(d, today)) {
    if (fs.dailyUse <= 0) continue
    if (fs.daysLeft <= (fs.feed.minDays ?? 10))
      out.push({ id: `f-${fs.feed.id}`, tone: fs.daysLeft <= 3 ? 'danger' : 'warn', title: `${fs.feed.name} ${Math.floor(fs.daysLeft)} kunga yetadi`, detail: `Qoldiq ${Math.round(fs.stock)} kg, kuniga ${Math.round(fs.dailyUse)} kg sarflanadi`, link: '/ombor' })
  }

  for (const a of act.filter((x) => x.type === 'calf' && !x.milkFeedingEnd && x.birthDate)) {
    const age = daysBetween(a.birthDate!, today)
    if (age >= s.weaningDays - 5)
      out.push({ id: `w-${a.id}`, tone: 'info', title: `${animalLabel(a)} — sutdan ajratish vaqti (${age} kunlik)`, animalId: a.id, link: `/hayvonlar/${a.id}` })
  }

  for (const a of act.filter(isFattening)) {
    const w = currentWeight(d, a)
    if (w && w >= s.targetSaleWeight)
      out.push({ id: `t-${a.id}`, tone: 'ok', title: `${animalLabel(a)} sotuv vazniga yetdi (${Math.round(w)} kg)`, animalId: a.id, link: `/hayvonlar/${a.id}` })
  }

  const order: Record<Tone, number> = { danger: 0, warn: 1, info: 2, ok: 3, muted: 4 }
  return out.sort((x, y) => order[x.tone] - order[y.tone])
}

export interface BullForecast {
  animal: Animal
  weight?: number
  entryWeight?: number
  days: number
  adg?: number
  feedCost: number
  vetCost: number
  totalCost: number
  valueNow?: number
  profitNow?: number
  daysToTarget?: number
  targetDate?: string
  profitAtTarget?: number
  feedCostPerKg?: number
}

export function bullForecast(d: FarmData, a: Animal, today = todayISO()): BullForecast {
  const s = settingsOf(d)
  const start = a.fatteningStart ?? entryDate(a)
  const end = a.status === 'active' ? today : a.exitDate ?? today
  const w = a.status === 'active' ? currentWeight(d, a) : a.saleWeight ?? currentWeight(d, a)
  const entryW = a.purchaseWeight ?? weightsOf(d, a.id).find((x) => x.date >= start)?.kg
  const g = adg(d, a, 60)
  const feedCost = feedCostOf(d, a, start, end)
  const vetCost = sum(d.health.filter((h) => h.animalId === a.id).map((h) => h.cost ?? 0))
  const totalCost = (a.purchasePrice ?? 0) + feedCost + vetCost
  const valueNow = a.status === 'active' ? (w ? w * s.livePricePerKg : undefined) : a.salePrice
  const daysToTarget = g && g > 0 && w && w < s.targetSaleWeight ? Math.ceil((s.targetSaleWeight - w) / g) : w && w >= s.targetSaleWeight ? 0 : undefined
  const dailyCost = dailyRationCost(d, rationFor(d, a, today))
  const profitAtTarget = daysToTarget !== undefined ? s.targetSaleWeight * s.livePricePerKg - (totalCost + daysToTarget * dailyCost) : undefined
  const gained = w && entryW ? w - entryW : undefined
  return {
    animal: a,
    weight: w,
    entryWeight: entryW,
    days: Math.max(0, daysBetween(start, end)),
    adg: g,
    feedCost,
    vetCost,
    totalCost,
    valueNow,
    profitNow: valueNow !== undefined ? valueNow - totalCost : undefined,
    daysToTarget,
    targetDate: daysToTarget !== undefined ? addDays(today, daysToTarget) : undefined,
    profitAtTarget,
    feedCostPerKg: gained && gained > 0 ? feedCost / gained : undefined,
  }
}

export interface Insight {
  id: string
  tone: Tone
  title: string
  text: string
}

export function insights(d: FarmData, today = todayISO()): Insight[] {
  const s = settingsOf(d)
  const out: Insight[] = []

  const stocks = feedStocks(d, today).filter((x) => x.dailyUse > 0)
  if (stocks.length) {
    const worst = [...stocks].sort((a, b) => a.daysLeft - b.daysLeft)[0]
    const need30 = stocks
      .map((x) => ({ x, need: Math.max(0, x.dailyUse * 30 - x.stock) }))
      .filter((y) => y.need > 0)
    const cost30 = sum(need30.map((y) => y.need * y.x.avgPrice))
    out.push({
      id: 'feed',
      tone: worst.daysLeft <= 7 ? 'danger' : worst.daysLeft <= 14 ? 'warn' : 'ok',
      title: 'Yem-xashak zaxirasi',
      text:
        `Hozirgi ratsion bo‘yicha eng birinchi ${worst.feed.name} tugaydi: ${Math.floor(worst.daysLeft)} kunga yetadi (${fmtDate(worst.runOutDate)}).` +
        (need30.length
          ? ` 30 kunlik zaxira uchun ${need30.map((y) => `${y.x.feed.name} ${Math.round(y.need).toLocaleString('ru-RU').replace(/\u00a0/g, ' ')} kg`).join(', ')} kerak — taxminan ${fmtMoneyShort(cost30)} ${s.currency}.`
          : ' Barcha yemlar kamida 30 kunga yetadi.'),
    })
  }

  const bulls = activeAnimals(d).filter(isFattening)
  if (bulls.length) {
    const fc = bulls.map((b) => bullForecast(d, b, today))
    const adgs = fc.map((f) => f.adg).filter((x): x is number => x !== undefined)
    const avgAdg = adgs.length ? sum(adgs) / adgs.length : 0
    const ready = fc.filter((f) => f.daysToTarget !== undefined && f.daysToTarget <= 30)
    void ready
    const slow = fc.filter((f) => f.adg !== undefined && f.adg < 0.7)
    out.push({
      id: 'bulls',
      tone: slow.length ? 'warn' : 'ok',
      title: 'Bo‘rdoqi buqalar',
      text:
        `${bulls.length} ta buqa kuniga o‘rtacha ${avgAdg.toFixed(2).replace('.', ',')} kg qo‘shyapti.` +
        (ready.length ? ` ${ready.length} tasi 30 kun ichida ${s.targetSaleWeight} kg ga yetadi — sotuvga tayyorlang.` : '') +
        (slow.length ? ` ${slow.map((f) => f.animal.name ?? f.animal.tagNo).join(', ')} sekin o‘smoqda (<0,7 kg/kun): ratsion va sog‘lig‘ini tekshiring.` : ''),
    })
  }

  const cows = activeAnimals(d).filter((a) => a.lactating)
  if (cows.length) {
    const week = milkBetween(d, addDays(today, -6), today) / 7
    const prev = milkBetween(d, addDays(today, -13), addDays(today, -7)) / 7
    const ch = prev ? (week - prev) / prev : 0
    const month = week * 30
    out.push({
      id: 'milk',
      tone: ch < -0.08 ? 'warn' : 'ok',
      title: 'Sut prognozi',
      text: `Kuniga o‘rtacha ${week.toFixed(0)} litr (${ch >= 0 ? '+' : ''}${(ch * 100).toFixed(0)}% o‘tgan haftaga nisbatan). Shu sur’atda 30 kunda ≈ ${Math.round(month).toLocaleString('ru-RU').replace(/\u00a0/g, ' ')} litr, ${fmtMoneyShort(month * s.milkPrice)} ${s.currency} daromad.`,
    })
  }

  const r = { from: toISO(new Date(parseISO(today).getFullYear(), parseISO(today).getMonth(), 1)), to: today }
  const f = financeSummary(d, r)
  const dayOfMonth = parseISO(today).getDate()
  const daysInMonth = new Date(parseISO(today).getFullYear(), parseISO(today).getMonth() + 1, 0).getDate()
  if (f.count) {
    const projProfit = (f.profit / dayOfMonth) * daysInMonth
    out.push({
      id: 'fin',
      tone: projProfit < 0 ? 'warn' : 'ok',
      title: 'Oy yakuni bashorati',
      text: `Shu oyda hozircha ${fmtMoneyShort(f.income)} kirim, ${fmtMoneyShort(f.expense)} chiqim. Shu sur’atda oy oxirigacha sof natija ≈ ${fmtMoneyShort(projProfit)} ${s.currency}.`,
    })
  }

  return out
}

export function herdCounts(d: FarmData) {
  const act = activeAnimals(d)
  const by = (t: AnimalType) => act.filter((a) => a.type === t).length
  return { total: act.length, cow: by('cow'), heifer: by('heifer'), bull: by('bull'), calf: by('calf'), lactating: act.filter((a) => a.lactating).length }
}
