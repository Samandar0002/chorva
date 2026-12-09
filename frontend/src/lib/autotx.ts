import type { Animal, Breeding, Collection, FarmData, FeedPurchase, HealthRec, Transaction } from './types'
import { animalLabel } from './calc'

export function autoIdsFor(c: Collection, id: string): string[] {
  if (c === 'animals') return [`auto-animals-${id}-buy`, `auto-animals-${id}-sell`]
  if (c === 'feedPurchases' || c === 'health' || c === 'breedings') return [`auto-${c}-${id}`]
  return []
}

export function autoTxFor(d: FarmData, c: Collection, rec: unknown): Transaction[] {
  const out: Transaction[] = []
  if (c === 'feedPurchases') {
    const p = rec as FeedPurchase
    const feed = d.feeds.find((f) => f.id === p.feedId)
    out.push({
      id: `auto-feedPurchases-${p.id}`,
      date: p.date,
      kind: 'expense',
      category: 'Yem-xashak',
      amount: Math.round(p.qtyKg * p.pricePerKg),
      note: `${feed?.name ?? 'Yem'} — ${p.qtyKg.toLocaleString('ru-RU')} kg${p.supplier ? `, ${p.supplier}` : ''}`,
      auto: `feedPurchases:${p.id}`,
    })
  }
  if (c === 'animals') {
    const a = rec as Animal
    if (a.origin === 'bought' && a.purchasePrice && a.purchaseDate)
      out.push({
        id: `auto-animals-${a.id}-buy`,
        date: a.purchaseDate,
        kind: 'expense',
        category: 'Mol sotib olish',
        amount: a.purchasePrice,
        note: `${animalLabel(a)} sotib olindi${a.purchaseWeight ? ` (${a.purchaseWeight} kg)` : ''}${a.seller ? `, ${a.seller}` : ''}`,
        animalId: a.id,
        auto: `animals:${a.id}`,
      })
    if ((a.status === 'sold' || a.status === 'slaughtered') && a.salePrice && a.exitDate)
      out.push({
        id: `auto-animals-${a.id}-sell`,
        date: a.exitDate,
        kind: 'income',
        category: a.status === 'slaughtered' ? 'Go‘sht sotish' : 'Mol sotish',
        amount: a.salePrice,
        note: `${animalLabel(a)} sotildi${a.saleWeight ? ` (${a.saleWeight} kg)` : ''}${a.buyer ? `, ${a.buyer}` : ''}`,
        animalId: a.id,
        auto: `animals:${a.id}`,
      })
  }
  if (c === 'health') {
    const h = rec as HealthRec
    if (h.cost)
      out.push({
        id: `auto-health-${h.id}`,
        date: h.date,
        kind: 'expense',
        category: 'Veterinariya',
        amount: h.cost,
        note: `${h.title}${h.drug ? ` — ${h.drug}` : ''}`,
        animalId: h.animalId,
        auto: `health:${h.id}`,
      })
  }
  if (c === 'breedings') {
    const b = rec as Breeding
    if (b.cost)
      out.push({
        id: `auto-breedings-${b.id}`,
        date: b.date,
        kind: 'expense',
        category: 'Urug‘lantirish',
        amount: b.cost,
        note: b.method === 'ai' ? `Sun’iy urug‘lantirish${b.semenCode ? `, urug‘ ${b.semenCode}` : ''}` : `Tabiiy qochirish${b.bullName ? `, ${b.bullName}` : ''}`,
        animalId: b.animalId,
        auto: `breedings:${b.id}`,
      })
  }
  return out
}
