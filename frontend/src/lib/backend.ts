import type { Collection, FarmData, FarmRef, Member, Profile, Role, User } from './types'
import { COLLECTIONS } from './types'
import { uid } from './format'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export interface Session {
  token: string
  user: User
  farms: FarmRef[]
}

export interface NewMember {
  fullName: string
  phone: string
  password: string
  role: Role
  profile?: Profile
}

export interface Backend {
  mode: 'local' | 'server'
  login(phone: string, password: string): Promise<Session>
  register(input: { fullName: string; phone: string; password: string; farmName: string; address?: string }): Promise<Session>
  me(token: string): Promise<Session>
  updateProfile(token: string, input: { fullName: string; profile: Profile }): Promise<User>
  changePassword(token: string, oldPassword: string, newPassword: string): Promise<void>
  createFarm(token: string, name: string, address?: string): Promise<FarmRef>
  updateFarm(token: string, farmId: string, name: string, address?: string): Promise<void>
  members(token: string, farmId: string): Promise<Member[]>
  addMember(token: string, farmId: string, m: NewMember): Promise<Member>
  updateMember(token: string, farmId: string, userId: string, role: Role): Promise<void>
  removeMember(token: string, farmId: string, userId: string): Promise<void>
  loadFarm(token: string, farmId: string): Promise<FarmData>
  put<T extends { id: string }>(token: string, farmId: string, c: Collection, rec: T): Promise<void>
  putMany<T extends { id: string }>(token: string, farmId: string, c: Collection, recs: T[]): Promise<void>
  remove(token: string, farmId: string, c: Collection, id: string): Promise<void>
}

export function emptyFarmData(): FarmData {
  return Object.fromEntries(COLLECTIONS.map((c) => [c, []])) as unknown as FarmData
}

// ---------------------------------------------------------------------------
// Server backend (Express + PostgreSQL)
// ---------------------------------------------------------------------------

function serverBackend(base: string): Backend {
  async function call<T>(path: string, token: string | null, method = 'GET', body?: unknown): Promise<T> {
    const headers: Record<string, string> = {}
    if (token) headers.Authorization = `Bearer ${token}`
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    let res: Response
    try {
      res = await fetch(`${base}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
    } catch {
      throw new ApiError(0, 'Server bilan aloqa yo‘q. Internetni tekshiring.')
    }
    if (res.status === 204) return undefined as T
    const data = await res.json().catch(() => null)
    if (!res.ok) throw new ApiError(res.status, data?.error ?? 'Xatolik yuz berdi')
    return data as T
  }

  return {
    mode: 'server',
    login: (phone, password) => call('/api/v2/auth/login', null, 'POST', { phone, password }),
    register: (input) => call('/api/v2/auth/register', null, 'POST', input),
    me: (token) => call('/api/v2/auth/me', token),
    updateProfile: (token, input) => call('/api/v2/auth/profile', token, 'PUT', input),
    changePassword: (token, oldPassword, newPassword) => call('/api/v2/auth/password', token, 'PUT', { oldPassword, newPassword }),
    createFarm: (token, name, address) => call('/api/v2/farms', token, 'POST', { name, address }),
    updateFarm: (token, farmId, name, address) => call(`/api/v2/farms/${farmId}`, token, 'PUT', { name, address }),
    members: (token, farmId) => call(`/api/v2/farms/${farmId}/members`, token),
    addMember: (token, farmId, m) => call(`/api/v2/farms/${farmId}/members`, token, 'POST', m),
    updateMember: (token, farmId, userId, role) => call(`/api/v2/farms/${farmId}/members/${userId}`, token, 'PUT', { role }),
    removeMember: (token, farmId, userId) => call(`/api/v2/farms/${farmId}/members/${userId}`, token, 'DELETE'),
    async loadFarm(token, farmId) {
      const data = await call<Partial<FarmData>>(`/api/v2/farms/${farmId}/records`, token)
      return { ...emptyFarmData(), ...data }
    },
    put: (token, farmId, c, rec) => call(`/api/v2/farms/${farmId}/records/${c}/${rec.id}`, token, 'PUT', rec),
    putMany: (token, farmId, c, recs) => call(`/api/v2/farms/${farmId}/records/${c}`, token, 'POST', { records: recs }),
    remove: (token, farmId, c, id) => call(`/api/v2/farms/${farmId}/records/${c}/${id}`, token, 'DELETE'),
  }
}

// ---------------------------------------------------------------------------
// Local backend (IndexedDB in this browser) — for the free static version
// ---------------------------------------------------------------------------

interface LUser extends User {
  pass: string
}
interface LFarm {
  id: string
  name: string
  address?: string
}
interface LMembership {
  userId: string
  farmId: string
  role: Role
}
interface Meta {
  users: LUser[]
  farms: LFarm[]
  memberships: LMembership[]
}

const DB_NAME = 'chorva-v2'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      db.createObjectStore('meta')
      const rec = db.createObjectStore('records', { keyPath: 'key' })
      rec.createIndex('farm', 'farmId')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function tx<T>(db: IDBDatabase, store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest | void): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode)
    const s = t.objectStore(store)
    const r = fn(s)
    t.oncomplete = () => resolve((r ? (r as IDBRequest).result : undefined) as T)
    t.onerror = () => reject(t.error)
    t.onabort = () => reject(t.error ?? new Error('IndexedDB abort'))
  })
}

async function hash(s: string): Promise<string> {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('chorva:' + s))
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  } catch {
    return 'plain:' + s
  }
}

function localBackend(): Backend {
  let dbp: Promise<IDBDatabase> | null = null
  const getDb = () => (dbp ??= openDb())

  async function readMeta(): Promise<Meta> {
    const db = await getDb()
    const m = await tx<Meta | undefined>(db, 'meta', 'readonly', (s) => s.get('meta'))
    return m ?? { users: [], farms: [], memberships: [] }
  }
  async function writeMeta(m: Meta) {
    const db = await getDb()
    await tx(db, 'meta', 'readwrite', (s) => s.put(m, 'meta'))
  }

  const fail = (status: number, msg: string): never => {
    throw new ApiError(status, msg)
  }

  function farmsOf(m: Meta, userId: string): FarmRef[] {
    return m.memberships
      .filter((x) => x.userId === userId)
      .map((x) => {
        const f = m.farms.find((ff) => ff.id === x.farmId)
        return { farmId: x.farmId, farmName: f?.name ?? '', address: f?.address, role: x.role }
      })
  }

  function publicUser(u: LUser): User {
    return { id: u.id, phone: u.phone, fullName: u.fullName, profile: u.profile }
  }

  async function auth(token: string): Promise<{ m: Meta; u: LUser }> {
    const m = await readMeta()
    const u = m.users.find((x) => x.id === token)
    if (!u) fail(401, 'Qaytadan kiring')
    return { m, u: u! }
  }

  function role(m: Meta, userId: string, farmId: string): Role {
    const r = m.memberships.find((x) => x.userId === userId && x.farmId === farmId)?.role
    if (!r) fail(403, 'Sizda bu fermaga kirish huquqi yo‘q')
    return r!
  }

  const normPhone = (p: string) => p.replace(/[^\d+]/g, '')

  return {
    mode: 'local',
    async login(phone, password) {
      const m = await readMeta()
      const u = m.users.find((x) => x.phone === normPhone(phone))
      if (!u || u.pass !== (await hash(password))) fail(401, 'Telefon raqam yoki parol noto‘g‘ri')
      return { token: u!.id, user: publicUser(u!), farms: farmsOf(m, u!.id) }
    },
    async register({ fullName, phone, password, farmName, address }) {
      const m = await readMeta()
      const p = normPhone(phone)
      if (p.length < 9) fail(422, 'Telefon raqamni to‘liq kiriting')
      if (password.length < 6) fail(422, 'Parol kamida 6 belgi bo‘lsin')
      if (m.users.some((x) => x.phone === p)) fail(409, 'Bu raqam bilan hisob allaqachon bor — Kirish bo‘limidan kiring')
      const u: LUser = { id: uid(), phone: p, fullName: fullName.trim(), pass: await hash(password) }
      const f: LFarm = { id: uid(), name: farmName.trim(), address }
      m.users.push(u)
      m.farms.push(f)
      m.memberships.push({ userId: u.id, farmId: f.id, role: 'ADMIN' })
      await writeMeta(m)
      return { token: u.id, user: publicUser(u), farms: farmsOf(m, u.id) }
    },
    async me(token) {
      const { m, u } = await auth(token)
      return { token, user: publicUser(u), farms: farmsOf(m, u.id) }
    },
    async updateProfile(token, { fullName, profile }) {
      const { m, u } = await auth(token)
      u.fullName = fullName
      u.profile = profile
      await writeMeta(m)
      return publicUser(u)
    },
    async changePassword(token, oldPassword, newPassword) {
      const { m, u } = await auth(token)
      if (u.pass !== (await hash(oldPassword))) fail(422, 'Joriy parol noto‘g‘ri')
      if (newPassword.length < 6) fail(422, 'Yangi parol kamida 6 belgi bo‘lsin')
      u.pass = await hash(newPassword)
      await writeMeta(m)
    },
    async createFarm(token, name, address) {
      const { m, u } = await auth(token)
      const f: LFarm = { id: uid(), name, address }
      m.farms.push(f)
      m.memberships.push({ userId: u.id, farmId: f.id, role: 'ADMIN' })
      await writeMeta(m)
      return { farmId: f.id, farmName: name, address, role: 'ADMIN' }
    },
    async updateFarm(token, farmId, name, address) {
      const { m, u } = await auth(token)
      if (role(m, u.id, farmId) !== 'ADMIN') fail(403, 'Faqat ferma egasi o‘zgartira oladi')
      const f = m.farms.find((x) => x.id === farmId)
      if (f) {
        f.name = name
        f.address = address
      }
      await writeMeta(m)
    },
    async members(token, farmId) {
      const { m, u } = await auth(token)
      role(m, u.id, farmId)
      return m.memberships
        .filter((x) => x.farmId === farmId)
        .map((x) => {
          const uu = m.users.find((y) => y.id === x.userId)!
          return { userId: uu.id, fullName: uu.fullName, phone: uu.phone, role: x.role, profile: uu.profile }
        })
    },
    async addMember(token, farmId, nm) {
      const { m, u } = await auth(token)
      if (role(m, u.id, farmId) !== 'ADMIN') fail(403, 'Faqat ferma egasi xodim qo‘sha oladi')
      const p = normPhone(nm.phone)
      if (p.length < 9) fail(422, 'Telefon raqamni to‘liq kiriting')
      let target = m.users.find((x) => x.phone === p)
      if (!target) {
        if ((nm.password ?? '').length < 6) fail(422, 'Parol kamida 6 belgi bo‘lsin')
        target = { id: uid(), phone: p, fullName: nm.fullName.trim(), pass: await hash(nm.password), profile: nm.profile }
        m.users.push(target)
      }
      if (m.memberships.some((x) => x.userId === target!.id && x.farmId === farmId)) fail(409, 'Bu odam fermada allaqachon bor')
      m.memberships.push({ userId: target.id, farmId, role: nm.role })
      await writeMeta(m)
      return { userId: target.id, fullName: target.fullName, phone: target.phone, role: nm.role, profile: target.profile }
    },
    async updateMember(token, farmId, userId, r) {
      const { m, u } = await auth(token)
      if (role(m, u.id, farmId) !== 'ADMIN') fail(403, 'Faqat ferma egasi rolni o‘zgartira oladi')
      const ms = m.memberships.find((x) => x.userId === userId && x.farmId === farmId)
      if (ms) ms.role = r
      await writeMeta(m)
    },
    async removeMember(token, farmId, userId) {
      const { m, u } = await auth(token)
      if (role(m, u.id, farmId) !== 'ADMIN') fail(403, 'Faqat ferma egasi olib tashlay oladi')
      if (userId === u.id) fail(422, 'O‘zingizni olib tashlay olmaysiz')
      m.memberships = m.memberships.filter((x) => !(x.userId === userId && x.farmId === farmId))
      await writeMeta(m)
    },
    async loadFarm(token, farmId) {
      const { m, u } = await auth(token)
      role(m, u.id, farmId)
      const db = await getDb()
      const rows = await tx<{ collection: Collection; data: { id: string } }[]>(db, 'records', 'readonly', (s) =>
        s.index('farm').getAll(farmId),
      )
      const out = emptyFarmData() as unknown as Record<Collection, unknown[]>
      for (const r of rows) out[r.collection]?.push(r.data)
      return out as unknown as FarmData
    },
    async put(token, farmId, c, rec) {
      const { m, u } = await auth(token)
      role(m, u.id, farmId)
      const db = await getDb()
      await tx(db, 'records', 'readwrite', (s) => s.put({ key: `${farmId}|${c}|${rec.id}`, farmId, collection: c, data: rec }))
    },
    async putMany(token, farmId, c, recs) {
      const { m, u } = await auth(token)
      role(m, u.id, farmId)
      const db = await getDb()
      await tx(db, 'records', 'readwrite', (s) => {
        for (const rec of recs) s.put({ key: `${farmId}|${c}|${rec.id}`, farmId, collection: c, data: rec })
      })
    },
    async remove(token, farmId, c, id) {
      const { m, u } = await auth(token)
      role(m, u.id, farmId)
      const db = await getDb()
      await tx(db, 'records', 'readwrite', (s) => s.delete(`${farmId}|${c}|${id}`))
    },
  }
}

export const LOCAL_MODE = import.meta.env.VITE_LOCAL === '1'

export const backend: Backend = LOCAL_MODE
  ? localBackend()
  : serverBackend((import.meta.env.VITE_API_URL ?? '').replace(/\/$/, ''))

export async function ensureLocalDemo(seedFn: () => Promise<void>) {
  if (!LOCAL_MODE) return
  const flag = 'chorva-v2-demo-seeded'
  try {
    if (localStorage.getItem(flag)) return
  } catch {
    /* ignore */
  }
  await seedFn()
  try {
    localStorage.setItem(flag, '1')
  } catch {
    /* ignore */
  }
}
