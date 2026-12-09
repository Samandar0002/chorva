import { useState, type ReactNode } from 'react'
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  PawPrint,
  Beef,
  Milk,
  Baby,
  HeartHandshake,
  Stethoscope,
  Warehouse,
  Wheat,
  Wallet,
  FileSpreadsheet,
  Users,
  Building2,
  Settings as SettingsIcon,
  UserRound,
  Plus,
  Menu,
  Moon,
  Sun,
  LogOut,
  ChevronDown,
  Check,
  Scale,
  Receipt,
  HandCoins,
  Syringe,
  Truck,
  Dna,
  ClipboardList,
} from 'lucide-react'
import { useAuth, useData, useTheme, LOCAL_MODE } from '../context/app'
import { ROLE_LABEL, type Role } from '../lib/types'
import { alerts } from '../lib/calc'
import { Avatar, cx, Modal } from './ui'
import { AnimalForm, BreedingForm, FeedPurchaseForm, HealthForm, TxForm, WeightForm } from './forms'

interface NavItem {
  to: string
  label: string
  icon: typeof LayoutDashboard
  roles?: Role[]
}

const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: 'Asosiy',
    items: [
      { to: '/', label: 'Bosh sahifa', icon: LayoutDashboard },
      { to: '/hayvonlar', label: 'Hayvonlar', icon: PawPrint },
      { to: '/vet', label: 'Mening fermalarim', icon: ClipboardList, roles: ['VETERINAR'] },
    ],
  },
  {
    title: 'Chorva',
    items: [
      { to: '/bordoqi', label: 'Bo‘rdoqi buqalar', icon: Beef },
      { to: '/sut', label: 'Sut va sog‘in', icon: Milk },
      { to: '/buzoqlar', label: 'Buzoqlar', icon: Baby },
      { to: '/urugantirish', label: 'Urug‘lantirish', icon: HeartHandshake },
      { to: '/veterinariya', label: 'Veterinariya', icon: Stethoscope },
    ],
  },
  {
    title: 'Ta’minot',
    items: [
      { to: '/ombor', label: 'Ombor (yem-xashak)', icon: Warehouse },
      { to: '/ratsion', label: 'Ratsion', icon: Wheat },
    ],
  },
  {
    title: 'Moliya',
    items: [
      { to: '/moliya', label: 'Kirim-chiqim', icon: Wallet, roles: ['ADMIN', 'BUXGALTER'] },
      { to: '/hisobotlar', label: 'Hisobot va eksport', icon: FileSpreadsheet },
    ],
  },
  {
    title: 'Boshqaruv',
    items: [
      { to: '/jamoa', label: 'Jamoa', icon: Users },
      { to: '/fermalar', label: 'Fermalar', icon: Building2 },
      { to: '/sozlamalar', label: 'Sozlamalar', icon: SettingsIcon },
      { to: '/profil', label: 'Profilim', icon: UserRound },
    ],
  },
]

function visible(items: NavItem[], role: Role) {
  return items.filter((i) => !i.roles || i.roles.includes(role))
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const { role } = useAuth()
  return (
    <nav className="flex flex-col gap-4">
      {NAV.map((g) => {
        const items = visible(g.items, role)
        if (!items.length) return null
        return (
          <div key={g.title}>
            <p className="mb-1 px-3 text-[10.5px] font-bold uppercase tracking-[0.08em] text-sidebar-text/45">{g.title}</p>
            {items.map((it) => (
              <NavLink
                key={it.to}
                to={it.to}
                end={it.to === '/'}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cx(
                    'group flex items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] font-semibold transition-colors',
                    isActive ? 'bg-white/12 text-white' : 'text-sidebar-text/75 hover:bg-white/6 hover:text-white',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <it.icon size={17} className={cx('shrink-0', isActive ? 'text-accent' : 'text-sidebar-text/60 group-hover:text-sidebar-text')} />
                    {it.label}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        )
      })}
    </nav>
  )
}

function Brand() {
  const { farm } = useAuth()
  return (
    <Link to="/" className="flex items-center gap-3 px-2">
      <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-accent to-[#b98410] shadow-lg">
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <path d="M4 10c0-3.3 2.7-6 6-6h12c3.3 0 6 2.7 6 6v6c0 2-1 3.8-2.7 4.9L14 28.5c-1.3.9-3 0-3-1.6V21H10c-3.3 0-6-2.7-6-6v-5z" fill="#1b1404" opacity="0.9" />
          <circle cx="22" cy="10" r="2.4" fill="#f2c445" />
        </svg>
      </span>
      <div className="min-w-0">
        <p className="text-[17px] font-extrabold leading-tight tracking-tight text-white">Chorva</p>
        <p className="truncate text-[11.5px] text-sidebar-text/60">{farm?.farmName ?? 'ferma boshqaruvi'}</p>
      </div>
    </Link>
  )
}

function FarmSwitcher() {
  const { farms, farm, selectFarm } = useAuth()
  const [open, setOpen] = useState(false)
  const nav = useNavigate()
  if (!farm) return null
  return (
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)} className="flex h-10 max-w-[220px] items-center gap-2 rounded-xl border border-line bg-surface px-3 text-[13.5px] font-semibold text-ink hover:border-primary">
        <Building2 size={16} className="shrink-0 text-primary" />
        <span className="truncate">{farm.farmName}</span>
        <ChevronDown size={14} className="shrink-0 text-muted" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="animate-rise absolute left-0 z-40 mt-2 w-72 overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-xl">
            <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wide text-faint">Fermalaringiz</p>
            {farms.map((f) => (
              <button
                key={f.farmId}
                onClick={() => {
                  selectFarm(f.farmId)
                  setOpen(false)
                  nav('/')
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-surface-2"
              >
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary-soft text-primary">
                  <Building2 size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-semibold text-ink">{f.farmName}</span>
                  <span className="block text-[11.5px] text-muted">{ROLE_LABEL[f.role]}</span>
                </span>
                {f.farmId === farm.farmId && <Check size={16} className="text-primary" />}
              </button>
            ))}
            <Link to="/fermalar" onClick={() => setOpen(false)} className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-primary hover:bg-primary-soft">
              <Plus size={15} /> Ferma qo‘shish / boshqarish
            </Link>
          </div>
        </>
      )}
    </div>
  )
}

function ThemeToggle() {
  const { dark, setPref, pref } = useTheme()
  return (
    <button
      onClick={() => setPref(dark ? 'light' : 'dark')}
      className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface text-muted transition-colors hover:border-primary hover:text-primary"
      title={pref === 'system' ? 'Tizim mavzusi' : dark ? 'Tungi rejim' : 'Kunduzgi rejim'}
      aria-label="Mavzuni almashtirish"
    >
      {dark ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  )
}

function UserMenu() {
  const { user, role, logout } = useAuth()
  const [open, setOpen] = useState(false)
  if (!user) return null
  return (
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)} className="flex items-center gap-2 rounded-xl p-1 pr-2 hover:bg-surface-3">
        <Avatar name={user.fullName} photo={user.profile?.photo} size={34} />
        <span className="hidden text-left md:block">
          <span className="block max-w-[140px] truncate text-[13px] font-semibold leading-tight text-ink">{user.fullName}</span>
          <span className="block text-[11px] text-muted">{ROLE_LABEL[role]}</span>
        </span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="animate-rise absolute right-0 z-40 mt-2 w-60 overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-xl">
            <Link to="/profil" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink hover:bg-surface-2">
              <UserRound size={16} /> Profilim
            </Link>
            <Link to="/sozlamalar" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink hover:bg-surface-2">
              <SettingsIcon size={16} /> Sozlamalar
            </Link>
            <button onClick={logout} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-danger hover:bg-danger-soft">
              <LogOut size={16} /> Chiqish
            </button>
          </div>
        </>
      )}
    </div>
  )
}

type QuickKind = 'weight' | 'milk' | 'feed' | 'expense' | 'income' | 'animal' | 'health' | 'breeding'

function QuickAdd({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { can } = useData()
  const nav = useNavigate()
  const [kind, setKind] = useState<QuickKind | null>(null)
  const items: { k: QuickKind; label: string; icon: typeof Scale; show: boolean; tone: string }[] = [
    { k: 'milk', label: 'Sut sog‘ildi', icon: Milk, show: can('milk'), tone: 'bg-info-soft text-info' },
    { k: 'weight', label: 'Vazn o‘lchandi', icon: Scale, show: can('weights'), tone: 'bg-primary-soft text-primary' },
    { k: 'feed', label: 'Yem olib kelindi', icon: Truck, show: can('feedPurchases'), tone: 'bg-accent-soft text-warn' },
    { k: 'expense', label: 'Xarajat', icon: Receipt, show: can('transactions'), tone: 'bg-danger-soft text-danger' },
    { k: 'income', label: 'Kirim', icon: HandCoins, show: can('transactions'), tone: 'bg-ok-soft text-ok' },
    { k: 'animal', label: 'Yangi hayvon', icon: PawPrint, show: can('animals'), tone: 'bg-primary-soft text-primary' },
    { k: 'health', label: 'Davolash / emlash', icon: Syringe, show: can('health'), tone: 'bg-danger-soft text-danger' },
    { k: 'breeding', label: 'Urug‘lantirish', icon: Dna, show: can('breedings'), tone: 'bg-info-soft text-info' },
  ]
  const close = () => {
    setKind(null)
    onClose()
  }
  return (
    <>
      <Modal open={open && !kind} onClose={onClose} title="Tezkor qo‘shish">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {items
            .filter((i) => i.show)
            .map((i) => (
              <button
                key={i.k}
                onClick={() => {
                  if (i.k === 'milk') {
                    onClose()
                    nav('/sut?kiritish=1')
                  } else setKind(i.k)
                }}
                className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-surface-2 p-3.5 text-center transition-all hover:-translate-y-0.5 hover:border-primary"
              >
                <span className={cx('grid h-11 w-11 place-items-center rounded-2xl', i.tone)}>
                  <i.icon size={20} />
                </span>
                <span className="text-[12.5px] font-semibold leading-tight text-ink">{i.label}</span>
              </button>
            ))}
        </div>
      </Modal>
      <WeightForm open={kind === 'weight'} onClose={close} />
      <FeedPurchaseForm open={kind === 'feed'} onClose={close} />
      <TxForm open={kind === 'expense'} onClose={close} kind="expense" />
      <TxForm open={kind === 'income'} onClose={close} kind="income" />
      <AnimalForm open={kind === 'animal'} onClose={close} />
      <HealthForm open={kind === 'health'} onClose={close} />
      <BreedingForm open={kind === 'breeding'} onClose={close} />
    </>
  )
}

export function Shell({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState(false)
  const [quick, setQuick] = useState(false)
  const { data } = useData()
  const loc = useLocation()
  const { role } = useAuth()
  const alertCount = alerts(data).filter((a) => a.tone === 'danger' || a.tone === 'warn').length

  const bottom = [
    { to: '/', label: 'Asosiy', icon: LayoutDashboard },
    { to: '/hayvonlar', label: 'Hayvonlar', icon: PawPrint },
    null,
    role === 'ADMIN' || role === 'BUXGALTER' ? { to: '/moliya', label: 'Moliya', icon: Wallet } : { to: '/veterinariya', label: 'Vet', icon: Stethoscope },
  ]

  return (
    <div className="min-h-dvh lg:pl-[264px]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col bg-sidebar lg:flex">
        <div className="px-3 pb-4 pt-5">
          <Brand />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
          <NavList />
        </div>
        {LOCAL_MODE && <p className="mx-4 mb-4 rounded-xl bg-white/6 p-3 text-[11px] leading-relaxed text-sidebar-text/60">Bepul versiya: ma’lumotlar shu qurilmada saqlanadi. Zaxira nusxani “Hisobot” bo‘limidan yuklab oling.</p>}
      </aside>

      <header className="sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur-xl">
        <div className="flex h-16 items-center gap-2 px-3 sm:px-5 lg:px-8">
          <button onClick={() => setMenu(true)} className="grid h-10 w-10 place-items-center rounded-xl text-ink hover:bg-surface-3 lg:hidden" aria-label="Menyu">
            <Menu size={20} />
          </button>
          <FarmSwitcher />
          <div className="flex-1" />
          <Link to="/" className="relative hidden h-10 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-[13px] font-semibold text-muted hover:border-primary sm:flex">
            <span className={cx('h-2 w-2 rounded-full', alertCount ? 'bg-danger' : 'bg-ok')} />
            {alertCount ? `${alertCount} ta eslatma` : 'Hammasi joyida'}
          </Link>
          <button onClick={() => setQuick(true)} className="hidden h-10 items-center gap-2 rounded-xl bg-primary px-4 text-[13.5px] font-semibold text-primary-fg shadow-sm hover:bg-primary-strong lg:flex">
            <Plus size={16} /> Qo‘shish
          </button>
          <ThemeToggle />
          <UserMenu />
        </div>
      </header>

      <main key={loc.pathname} className="animate-rise mx-auto w-full max-w-[1400px] px-3 pb-28 pt-5 sm:px-5 lg:px-8 lg:pb-12">
        {children}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        <div className="grid h-[64px] grid-cols-5 items-center">
          {bottom.map((b, i) =>
            b ? (
              <NavLink key={b.to} to={b.to} end={b.to === '/'} className={({ isActive }) => cx('flex flex-col items-center gap-0.5 text-[10.5px] font-semibold', isActive ? 'text-primary' : 'text-faint')}>
                <b.icon size={21} />
                {b.label}
              </NavLink>
            ) : (
              <div key={i} className="flex justify-center">
                <button onClick={() => setQuick(true)} className="-mt-6 grid h-14 w-14 place-items-center rounded-2xl bg-primary text-primary-fg shadow-lg shadow-primary/30 active:scale-95" aria-label="Qo‘shish">
                  <Plus size={26} />
                </button>
              </div>
            ),
          )}
          <button onClick={() => setMenu(true)} className="flex flex-col items-center gap-0.5 text-[10.5px] font-semibold text-faint">
            <Menu size={21} />
            Menyu
          </button>
        </div>
      </nav>

      {menu && (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setMenu(false)}>
          <div className="absolute inset-0 bg-black/50" />
          <div className="animate-rise absolute inset-y-0 left-0 flex w-[84%] max-w-[320px] flex-col bg-sidebar" onClick={(e) => e.stopPropagation()}>
            <div className="px-3 pb-4 pt-5">
              <Brand />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-6">
              <NavList onNavigate={() => setMenu(false)} />
            </div>
          </div>
        </div>
      )}

      <QuickAdd open={quick} onClose={() => setQuick(false)} />
    </div>
  )
}


