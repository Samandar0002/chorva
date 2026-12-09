import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { backend, ApiError, emptyFarmData, LOCAL_MODE, ensureLocalDemo, type Session } from '../lib/backend'
import type { Collection, FarmData, FarmRef, Member, Role, Settings, User } from '../lib/types'
import { canWrite, DEFAULT_SETTINGS, HIDDEN_FOR } from '../lib/types'
import { autoIdsFor, autoTxFor } from '../lib/autotx'
import { createDemoWorld } from '../lib/demo'
import { toast } from '../components/ui'

// ---------------------------------------------------------------------------
// Theme
// ---------------------------------------------------------------------------

type ThemePref = 'light' | 'dark' | 'system'

const ThemeCtx = createContext<{ pref: ThemePref; dark: boolean; setPref: (p: ThemePref) => void }>({ pref: 'system', dark: false, setPref: () => {} })

function readPref(): ThemePref {
  try {
    const v = localStorage.getItem('chorva-theme')
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [pref, setPrefState] = useState<ThemePref>(readPref)
  const [sysDark, setSysDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const on = () => setSysDark(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  const dark = pref === 'dark' || (pref === 'system' && sysDark)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0a110e' : '#12261d')
  }, [dark])
  const setPref = (p: ThemePref) => {
    setPrefState(p)
    try {
      localStorage.setItem('chorva-theme', p)
    } catch {
      /* ignore */
    }
  }
  return <ThemeCtx.Provider value={{ pref, dark, setPref }}>{children}</ThemeCtx.Provider>
}

export const useTheme = () => useContext(ThemeCtx)

// ---------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------

const TOKEN_KEY = 'chorva-v2-token'
const FARM_KEY = 'chorva-v2-farm'

const ls = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k)
    } catch {
      return null
    }
  },
  set: (k: string, v: string | null) => {
    try {
      if (v === null) localStorage.removeItem(k)
      else localStorage.setItem(k, v)
    } catch {
      /* ignore */
    }
  },
}

interface AuthState {
  ready: boolean
  token: string | null
  user: User | null
  farms: FarmRef[]
  farm: FarmRef | null
  role: Role
  login: (phone: string, password: string) => Promise<void>
  register: (input: { fullName: string; phone: string; password: string; farmName: string; address?: string }) => Promise<void>
  logout: () => void
  selectFarm: (farmId: string) => void
  refresh: () => Promise<void>
  setUser: (u: User) => void
}

const AuthCtx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [token, setToken] = useState<string | null>(ls.get(TOKEN_KEY))
  const [user, setUser] = useState<User | null>(null)
  const [farms, setFarms] = useState<FarmRef[]>([])
  const [farmId, setFarmId] = useState<string | null>(ls.get(FARM_KEY))

  const apply = useCallback((s: Session) => {
    setToken(s.token)
    ls.set(TOKEN_KEY, s.token)
    setUser(s.user)
    setFarms(s.farms)
    const keep = s.farms.find((f) => f.farmId === ls.get(FARM_KEY)) ?? s.farms[0]
    setFarmId(keep?.farmId ?? null)
    ls.set(FARM_KEY, keep?.farmId ?? null)
  }, [])

  const logout = useCallback(() => {
    ls.set(TOKEN_KEY, null)
    setToken(null)
    setUser(null)
    setFarms([])
  }, [])

  useEffect(() => {
    ;(async () => {
      await ensureLocalDemo(createDemoWorld).catch(() => undefined)
      const t = ls.get(TOKEN_KEY)
      if (t) {
        try {
          apply(await backend.me(t))
        } catch {
          logout()
        }
      }
      setReady(true)
    })()
  }, [apply, logout])

  const value = useMemo<AuthState>(() => {
    const farm = farms.find((f) => f.farmId === farmId) ?? null
    return {
      ready,
      token,
      user,
      farms,
      farm,
      role: farm?.role ?? 'XODIM',
      login: async (phone, password) => apply(await backend.login(phone, password)),
      register: async (input) => apply(await backend.register(input)),
      logout,
      selectFarm: (id) => {
        setFarmId(id)
        ls.set(FARM_KEY, id)
      },
      refresh: async () => {
        if (token) apply(await backend.me(token))
      },
      setUser,
    }
  }, [ready, token, user, farms, farmId, apply, logout])

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}

export function useAuth() {
  const c = useContext(AuthCtx)
  if (!c) throw new Error('AuthProvider kerak')
  return c
}

// ---------------------------------------------------------------------------
// Farm data
// ---------------------------------------------------------------------------

interface DataState {
  data: FarmData
  settings: Settings
  loading: boolean
  error: string | null
  members: Member[]
  reload: () => Promise<void>
  reloadMembers: () => Promise<void>
  can: (c: Collection) => boolean
  sees: (c: Collection) => boolean
  save: <T extends { id: string }>(c: Collection, rec: T, opts?: { silent?: boolean }) => Promise<void>
  saveMany: <T extends { id: string }>(c: Collection, recs: T[]) => Promise<void>
  remove: (c: Collection, id: string) => Promise<void>
}

const DataCtx = createContext<DataState | null>(null)

export function DataProvider({ children }: { children: ReactNode }) {
  const { token, farm, role, logout } = useAuth()
  const farmId = farm?.farmId
  const [data, setData] = useState<FarmData>(emptyFarmData)
  const [members, setMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const dataRef = useRef(data)
  dataRef.current = data

  const handle = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) logout()
      const msg = e instanceof Error ? e.message : 'Xatolik'
      toast(msg, 'danger')
      throw e
    },
    [logout],
  )

  const reload = useCallback(async () => {
    if (!token || !farmId) return
    try {
      const d = await backend.loadFarm(token, farmId)
      setData(d)
      setError(null)
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) logout()
      setError(e instanceof Error ? e.message : 'Ma’lumot yuklanmadi')
    } finally {
      setLoading(false)
    }
  }, [token, farmId, logout])

  const reloadMembers = useCallback(async () => {
    if (!token || !farmId) return
    try {
      setMembers(await backend.members(token, farmId))
    } catch {
      setMembers([])
    }
  }, [token, farmId])

  useEffect(() => {
    setLoading(true)
    setData(emptyFarmData())
    reload()
    reloadMembers()
  }, [reload, reloadMembers])

  const upsertLocal = (c: Collection, recs: { id: string }[]) =>
    setData((d) => {
      const list = [...(d[c] as { id: string }[])]
      for (const r of recs) {
        const i = list.findIndex((x) => x.id === r.id)
        if (i >= 0) list[i] = r
        else list.push(r)
      }
      return { ...d, [c]: list }
    })

  const removeLocal = (c: Collection, ids: string[]) =>
    setData((d) => ({ ...d, [c]: (d[c] as { id: string }[]).filter((x) => !ids.includes(x.id)) }))

  const syncAuto = useCallback(
    async (c: Collection, rec: { id: string } | null, id: string) => {
      if (!token || !farmId) return
      const ids = autoIdsFor(c, id)
      if (!ids.length) return
      const want = rec ? autoTxFor({ ...dataRef.current }, c, rec) : []
      const wantIds = new Set(want.map((t) => t.id))
      const stale = ids.filter((x) => !wantIds.has(x) && dataRef.current.transactions.some((t) => t.id === x))
      if (want.length) {
        upsertLocal('transactions', want)
        await backend.putMany(token, farmId, 'transactions', want).catch(() => undefined)
      }
      for (const s of stale) {
        removeLocal('transactions', [s])
        await backend.remove(token, farmId, 'transactions', s).catch(() => undefined)
      }
    },
    [token, farmId],
  )

  const value = useMemo<DataState>(
    () => ({
      data,
      settings: { ...DEFAULT_SETTINGS, ...(data.settings[0] ?? {}) },
      loading,
      error,
      members,
      reload,
      reloadMembers,
      can: (c) => canWrite(role, c),
      sees: (c) => !HIDDEN_FOR[role].includes(c),
      save: async (c, rec, opts) => {
        if (!token || !farmId) return
        try {
          upsertLocal(c, [rec])
          await backend.put(token, farmId, c, rec)
          await syncAuto(c, rec, rec.id)
          if (!opts?.silent) toast('Saqlandi')
        } catch (e) {
          await reload()
          handle(e)
        }
      },
      saveMany: async (c, recs) => {
        if (!token || !farmId || !recs.length) return
        try {
          upsertLocal(c, recs)
          await backend.putMany(token, farmId, c, recs)
          for (const r of recs) await syncAuto(c, r, r.id)
          toast(`${recs.length} ta yozuv saqlandi`)
        } catch (e) {
          await reload()
          handle(e)
        }
      },
      remove: async (c, id) => {
        if (!token || !farmId) return
        try {
          removeLocal(c, [id])
          await backend.remove(token, farmId, c, id)
          await syncAuto(c, null, id)
          toast('O‘chirildi')
        } catch (e) {
          await reload()
          handle(e)
        }
      },
    }),
    [data, loading, error, members, reload, reloadMembers, role, token, farmId, syncAuto, handle],
  )

  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>
}

export function useData() {
  const c = useContext(DataCtx)
  if (!c) throw new Error('DataProvider kerak')
  return c
}

export { LOCAL_MODE }
