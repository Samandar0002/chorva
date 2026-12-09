// Frontend bilan bir xil huquqlar (frontend/src/lib/types.ts dagi WRITE_ACCESS / HIDDEN_FOR)
export const ROLES = ['ADMIN', 'VETERINAR', 'XODIM', 'BUXGALTER']

export const COLLECTIONS = [
  'animals', 'weights', 'milk', 'breedings', 'health', 'feeds',
  'feedPurchases', 'feedAdjusts', 'rations', 'transactions', 'settings',
]

const WRITE_ACCESS = {
  ADMIN: COLLECTIONS,
  VETERINAR: ['animals', 'weights', 'breedings', 'health', 'milk'],
  XODIM: ['weights', 'milk', 'feedAdjusts'],
  BUXGALTER: ['transactions', 'feedPurchases', 'feeds', 'feedAdjusts'],
}

const HIDDEN_FOR = {
  VETERINAR: ['transactions'],
  XODIM: ['transactions'],
}

export const canRead = (role, c) => !(HIDDEN_FOR[role] ?? []).includes(c)
export const canWriteCollection = (role, c) => (WRITE_ACCESS[role] ?? []).includes(c)

/**
 * Avtomatik moliya yozuvlari (id: auto-<collection>-<id>[-buy|-sell]) manba to‘plamga
 * yoza oladigan rol tomonidan ham saqlanishi mumkin.
 */
export function canWrite(role, c, id) {
  if (canWriteCollection(role, c)) return true
  if (c === 'transactions' && typeof id === 'string' && id.startsWith('auto-')) {
    const src = id.slice(5).split('-')[0]
    return COLLECTIONS.includes(src) && src !== 'transactions' && canWriteCollection(role, src)
  }
  return false
}
