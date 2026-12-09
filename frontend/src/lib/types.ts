export type Role = 'ADMIN' | 'VETERINAR' | 'XODIM' | 'BUXGALTER'

export interface Profile {
  specialization?: string
  experienceYears?: number
  region?: string
  bio?: string
  photo?: string
  license?: string
}

export interface User {
  id: string
  phone: string
  fullName: string
  profile?: Profile
}

export interface FarmRef {
  farmId: string
  farmName: string
  role: Role
  address?: string
}

export interface Member {
  userId: string
  fullName: string
  phone: string
  role: Role
  profile?: Profile
}

export type AnimalType = 'cow' | 'heifer' | 'bull' | 'calf'
export type AnimalStatus = 'active' | 'sold' | 'dead' | 'slaughtered'
export type Health = 'healthy' | 'observation' | 'treatment' | 'sick'

export interface Animal {
  id: string
  tagNo: string
  name?: string
  type: AnimalType
  sex: 'F' | 'M'
  breed: string
  color?: string
  birthDate?: string
  group?: string
  status: AnimalStatus
  health: Health
  photo?: string

  origin: 'born' | 'bought'
  purchaseDate?: string
  purchasePrice?: number
  purchaseWeight?: number
  seller?: string

  motherId?: string
  fatherInfo?: string
  birthWeight?: number
  milkFeedingEnd?: string
  feedStartDate?: string

  fatteningStart?: string
  lactating?: boolean
  dryOffDate?: string

  exitDate?: string
  salePrice?: number
  saleWeight?: number
  buyer?: string
  exitNote?: string

  notes?: string
  createdAt: string
}

export interface WeightRec {
  id: string
  animalId: string
  date: string
  kg: number
  note?: string
}

export interface MilkRec {
  id: string
  animalId: string
  date: string
  morning?: number
  evening?: number
}

export interface Breeding {
  id: string
  animalId: string
  date: string
  method: 'natural' | 'ai'
  bullId?: string
  bullName?: string
  semenCode?: string
  semenBreed?: string
  semenPhoto?: string
  technician?: string
  cost?: number
  checkDate?: string
  result: 'pending' | 'pregnant' | 'open'
  calvingDate?: string
  calfId?: string
  notes?: string
}

export type HealthType = 'vaccine' | 'treatment' | 'checkup' | 'deworm' | 'other'

export interface HealthRec {
  id: string
  animalId: string
  date: string
  type: HealthType
  title: string
  drug?: string
  dose?: string
  cost?: number
  vetId?: string
  vetName?: string
  nextDate?: string
  withdrawalUntil?: string
  resolved?: boolean
  notes?: string
}

export type FeedCategory = 'silos' | 'somon' | 'pichan' | 'yem' | 'kombikorm' | 'kepak' | 'shrot' | 'mineral' | 'sut' | 'boshqa'

export interface Feed {
  id: string
  name: string
  category: FeedCategory
  unit: 'kg'
  minDays?: number
}

export interface FeedPurchase {
  id: string
  feedId: string
  date: string
  qtyKg: number
  pricePerKg: number
  supplier?: string
  note?: string
}

export interface FeedAdjust {
  id: string
  feedId: string
  date: string
  qtyKg: number
  reason: string
}

export interface RationItem {
  feedId: string
  kg: number
}

export interface Ration {
  id: string
  name: string
  scope: AnimalType | 'animal'
  animalId?: string
  items: RationItem[]
  startDate: string
}

export type TxKind = 'income' | 'expense'

export interface Transaction {
  id: string
  date: string
  kind: TxKind
  category: string
  amount: number
  note?: string
  animalId?: string
  liters?: number
  auto?: string
}

export interface Settings {
  id: 'main'
  currency: string
  milkPrice: number
  livePricePerKg: number
  targetSaleWeight: number
  gestationDays: number
  dryPeriodDays: number
  weaningDays: number
}

export interface FarmData {
  animals: Animal[]
  weights: WeightRec[]
  milk: MilkRec[]
  breedings: Breeding[]
  health: HealthRec[]
  feeds: Feed[]
  feedPurchases: FeedPurchase[]
  feedAdjusts: FeedAdjust[]
  rations: Ration[]
  transactions: Transaction[]
  settings: Settings[]
}

export type Collection = keyof FarmData

export const COLLECTIONS: Collection[] = [
  'animals',
  'weights',
  'milk',
  'breedings',
  'health',
  'feeds',
  'feedPurchases',
  'feedAdjusts',
  'rations',
  'transactions',
  'settings',
]

export const DEFAULT_SETTINGS: Settings = {
  id: 'main',
  currency: 'so‘m',
  milkPrice: 6000,
  livePricePerKg: 48000,
  targetSaleWeight: 550,
  gestationDays: 283,
  dryPeriodDays: 60,
  weaningDays: 75,
}

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: 'Ferma egasi',
  VETERINAR: 'Veterinar',
  XODIM: 'Xodim',
  BUXGALTER: 'Buxgalter',
}

export const WRITE_ACCESS: Record<Role, Collection[] | 'all'> = {
  ADMIN: 'all',
  VETERINAR: ['animals', 'weights', 'breedings', 'health', 'milk'],
  XODIM: ['weights', 'milk', 'feedAdjusts'],
  BUXGALTER: ['transactions', 'feedPurchases', 'feeds', 'feedAdjusts'],
}

export const HIDDEN_FOR: Record<Role, Collection[]> = {
  ADMIN: [],
  VETERINAR: ['transactions'],
  XODIM: ['transactions'],
  BUXGALTER: [],
}

export function canWrite(role: Role, c: Collection) {
  const w = WRITE_ACCESS[role]
  return w === 'all' || w.includes(c)
}
