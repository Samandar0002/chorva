export const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
export const MONTHS_SHORT = ['yan', 'fev', 'mar', 'apr', 'may', 'iyun', 'iyul', 'avg', 'sen', 'okt', 'noy', 'dek']
export const WEEKDAYS_SHORT = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh']

export const DAY_MS = 86400000

export function todayISO(): string {
  const d = new Date()
  return toISO(d)
}

export function toISO(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseISO(s: string): Date {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export function addDays(s: string, n: number): string {
  const d = parseISO(s)
  d.setDate(d.getDate() + n)
  return toISO(d)
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / DAY_MS)
}

export function fmtDate(s?: string): string {
  if (!s) return '—'
  const d = parseISO(s)
  return `${d.getDate()}-${MONTHS[d.getMonth()]}, ${d.getFullYear()}`
}

export function fmtDateShort(s?: string): string {
  if (!s) return '—'
  const d = parseISO(s)
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`
}

export function fmtNum(n: number | undefined | null, digits = 0): string {
  if (n === undefined || n === null || Number.isNaN(n)) return '—'
  const fixed = Math.abs(n) >= 1000 ? Math.round(n) : Number(n.toFixed(digits))
  return fixed.toLocaleString('ru-RU').replace(/,/g, '.').replace(/ /g, ' ')
}

export function fmtMoney(n: number | undefined | null, currency = 'so‘m'): string {
  if (n === undefined || n === null || Number.isNaN(n)) return '—'
  return `${fmtNum(Math.round(n))} ${currency}`
}

export function fmtMoneyShort(n: number): string {
  const a = Math.abs(n)
  const sign = n < 0 ? '−' : ''
  if (a >= 1e9) return `${sign}${(a / 1e9).toFixed(a >= 1e10 ? 0 : 1).replace('.', ',')} mlrd`
  if (a >= 1e6) return `${sign}${(a / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace('.', ',')} mln`
  if (a >= 1e3) return `${sign}${Math.round(a / 1e3)} ming`
  return `${sign}${Math.round(a)}`
}

export function fmtKg(n: number | undefined | null, digits = 0): string {
  if (n === undefined || n === null || Number.isNaN(n)) return '—'
  if (Math.abs(n) >= 10000) return `${fmtNum(n / 1000, 1)} t`
  return `${fmtNum(n, digits)} kg`
}

export function ageLabel(birth?: string, at = todayISO()): string {
  if (!birth) return '—'
  const days = daysBetween(birth, at)
  if (days < 0) return '—'
  if (days < 60) return `${days} kunlik`
  const months = Math.floor(days / 30.44)
  if (months < 24) return `${months} oylik`
  const y = Math.floor(months / 12)
  const m = months % 12
  return m ? `${y} yosh ${m} oy` : `${y} yosh`
}

export function relDays(s: string, from = todayISO()): string {
  const n = daysBetween(from, s)
  if (n === 0) return 'bugun'
  if (n === 1) return 'ertaga'
  if (n === -1) return 'kecha'
  if (n > 0) return `${n} kundan keyin`
  return `${-n} kun oldin`
}

export function pct(n: number): string {
  if (!Number.isFinite(n)) return '—'
  const s = (n * 100).toFixed(Math.abs(n) < 0.1 ? 1 : 0)
  return `${n > 0 ? '+' : ''}${s}%`
}

export function uid(): string {
  const c = globalThis.crypto as Crypto | undefined
  if (c && 'randomUUID' in c) return c.randomUUID()
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

export function sum(arr: number[]): number {
  let s = 0
  for (const v of arr) s += v || 0
  return s
}
