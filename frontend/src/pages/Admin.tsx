import { useCallback, useEffect, useMemo, useState } from 'react'
import { Building2, Copy, KeyRound, LogOut, MapPin, Pause, Pencil, Phone, Play, Plus, RefreshCw, Trash2, Users } from 'lucide-react'
import { useAuth } from '../context/app'
import { backend } from '../lib/backend'
import type { AdminFarm, NewFarmInput } from '../lib/types'
import { fmtDateShort, fmtNum } from '../lib/format'
import { Badge, Button, Card, ConfirmButton, Empty, Field, Icon3D, Input, Modal, PageHeader, SearchBox, Segmented, Spinner, Stat, Textarea, toast } from '../components/ui'
import { ThemeToggle } from '../components/layout'

const siteUrl = () => location.origin + location.pathname

function genPassword() {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789'
  let s = ''
  const r = new Uint32Array(8)
  crypto.getRandomValues(r)
  for (const n of r) s += a[n % a.length]
  return s
}

function copy(text: string) {
  navigator.clipboard?.writeText(text).then(
    () => toast('Nusxalandi'),
    () => toast('Nusxalab bo‘lmadi — qo‘lda belgilang', 'danger'),
  )
}

interface Creds {
  farm: string
  name: string
  phone: string
  password?: string
}

function CredsCard({ c, onClose }: { c: Creds; onClose: () => void }) {
  const text = `Chorva — ${c.farm}\nSayt: ${siteUrl()}\nTelefon: ${c.phone}\n${c.password ? `Parol: ${c.password}\n` : 'Parol: avvalgi parolingiz\n'}Kirgandan keyin parolni “Profil” bo‘limida o‘zgartiring.`
  return (
    <Modal
      open
      onClose={onClose}
      title="Egasiga yuboring"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Yopish
          </Button>
          <Button icon={<Copy size={15} />} onClick={() => copy(text)}>
            Nusxalash
          </Button>
        </>
      }
    >
      <p className="mb-3 text-[13px] text-muted">
        <b className="text-ink">{c.name}</b> shu ma’lumot bilan kirib, fermasini yuritadi va jamoasini o‘zi qo‘shadi. Parol faqat hozir ko‘rinadi.
      </p>
      <pre className="whitespace-pre-wrap break-words rounded-2xl bg-surface-2 p-4 font-mono text-[13px] leading-relaxed text-ink">{text}</pre>
    </Modal>
  )
}

function CreateFarm({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (f: AdminFarm, c: Creds) => void }) {
  const { token } = useAuth()
  const blank: NewFarmInput = { farmName: '', address: '', note: '', ownerName: '', ownerPhone: '+998', ownerPassword: '' }
  const [v, setV] = useState<NewFarmInput>(blank)
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof NewFarmInput>(k: K, x: NewFarmInput[K]) => setV((o) => ({ ...o, [k]: x }))
  useEffect(() => {
    if (open) setV({ ...blank, ownerPassword: genPassword() })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Yangi ferma ochish"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button
            loading={busy}
            onClick={async () => {
              if (!token) return
              setBusy(true)
              try {
                const f = await backend.adminCreateFarm(token, v)
                onDone(f, { farm: f.name, name: f.owner?.fullName ?? v.ownerName, phone: f.owner?.phone ?? v.ownerPhone, password: f.ownerCreated ? v.ownerPassword : undefined })
              } catch (e) {
                toast(e instanceof Error ? e.message : 'Xatolik', 'danger')
              } finally {
                setBusy(false)
              }
            }}
          >
            Fermani ochish
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        <p className="text-[11.5px] font-bold uppercase tracking-wide text-faint">Ferma</p>
        <Field label="Ferma nomi" required>
          <Input value={v.farmName} onChange={(e) => set('farmName', e.target.value)} placeholder="Karimov fermer xo‘jaligi" />
        </Field>
        <Field label="Manzil">
          <Input value={v.address} onChange={(e) => set('address', e.target.value)} placeholder="Viloyat, tuman, qishloq" />
        </Field>
        <Field label="Izoh (faqat sizga ko‘rinadi)">
          <Textarea rows={2} value={v.note} onChange={(e) => set('note', e.target.value)} placeholder="Masalan: to‘lov, shartnoma, kelishuv" />
        </Field>
        <p className="mt-1 text-[11.5px] font-bold uppercase tracking-wide text-faint">Ferma egasi</p>
        <Field label="Ism familiya" required>
          <Input value={v.ownerName} onChange={(e) => set('ownerName', e.target.value)} autoComplete="off" />
        </Field>
        <Field label="Telefon raqam" required hint="Shu raqam bilan tizimga kiradi">
          <Input value={v.ownerPhone} onChange={(e) => set('ownerPhone', e.target.value)} type="tel" inputMode="tel" autoComplete="off" />
        </Field>
        <Field label="Boshlang‘ich parol" required hint="Raqam tizimda allaqachon bo‘lsa, eski paroli o‘zgarmaydi">
          <div className="flex gap-2">
            <Input value={v.ownerPassword} onChange={(e) => set('ownerPassword', e.target.value)} autoComplete="off" className="font-mono" />
            <Button variant="secondary" icon={<RefreshCw size={15} />} onClick={() => set('ownerPassword', genPassword())} aria-label="Yangi parol">
              <span className="hidden sm:inline">Yangi</span>
            </Button>
          </div>
        </Field>
      </div>
    </Modal>
  )
}

function EditFarm({ farm, onClose, onSaved }: { farm: AdminFarm; onClose: () => void; onSaved: () => void }) {
  const { token } = useAuth()
  const [name, setName] = useState(farm.name)
  const [address, setAddress] = useState(farm.address ?? '')
  const [note, setNote] = useState(farm.note ?? '')
  const [busy, setBusy] = useState(false)
  return (
    <Modal
      open
      onClose={onClose}
      title="Fermani tahrirlash"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button
            loading={busy}
            onClick={async () => {
              if (!token) return
              setBusy(true)
              try {
                await backend.adminUpdateFarm(token, farm.farmId, { name, address, note })
                toast('Saqlandi')
                onSaved()
              } catch (e) {
                toast(e instanceof Error ? e.message : 'Xatolik', 'danger')
              } finally {
                setBusy(false)
              }
            }}
          >
            Saqlash
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        <Field label="Ferma nomi" required>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Manzil">
          <Input value={address} onChange={(e) => setAddress(e.target.value)} />
        </Field>
        <Field label="Izoh">
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}

function ResetPassword({ farm, onClose, onDone }: { farm: AdminFarm; onClose: () => void; onDone: (c: Creds) => void }) {
  const { token } = useAuth()
  const [pw, setPw] = useState(genPassword)
  const [busy, setBusy] = useState(false)
  if (!farm.owner) return null
  const o = farm.owner
  return (
    <Modal
      open
      onClose={onClose}
      title="Egasining parolini tiklash"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button
            loading={busy}
            onClick={async () => {
              if (!token) return
              setBusy(true)
              try {
                await backend.adminResetPassword(token, o.userId, pw)
                onDone({ farm: farm.name, name: o.fullName, phone: o.phone, password: pw })
              } catch (e) {
                toast(e instanceof Error ? e.message : 'Xatolik', 'danger')
              } finally {
                setBusy(false)
              }
            }}
          >
            Parolni o‘rnatish
          </Button>
        </>
      }
    >
      <p className="mb-3 text-[13px] text-muted">
        <b className="text-ink">{o.fullName}</b> ({o.phone}) uchun yangi parol. Eski parol ishlamay qoladi.
      </p>
      <div className="flex gap-2">
        <Input value={pw} onChange={(e) => setPw(e.target.value)} className="font-mono" />
        <Button variant="secondary" icon={<RefreshCw size={15} />} onClick={() => setPw(genPassword())} aria-label="Yangi parol" />
      </div>
    </Modal>
  )
}

function FarmCard({ f, onEdit, onReset, onChanged }: { f: AdminFarm; onEdit: () => void; onReset: () => void; onChanged: () => void }) {
  const { token } = useAuth()
  const [busy, setBusy] = useState(false)
  const toggle = async () => {
    if (!token) return
    setBusy(true)
    try {
      await backend.adminUpdateFarm(token, f.farmId, { active: !f.active })
      toast(f.active ? 'Ferma to‘xtatildi — a’zolari kira olmaydi' : 'Ferma qayta faollashtirildi')
      onChanged()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Xatolik', 'danger')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card className={f.active ? 'flex flex-col gap-3' : 'flex flex-col gap-3 opacity-80'}>
      <div className="flex items-start gap-3">
        <span className={f.active ? 'grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary' : 'grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-danger-soft text-danger'}>
          <Building2 size={21} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="min-w-0 break-words text-[15.5px] font-bold text-ink">{f.name}</p>
            <Badge tone={f.active ? 'ok' : 'danger'}>{f.active ? 'Faol' : 'To‘xtatilgan'}</Badge>
          </div>
          <p className="mt-0.5 flex items-center gap-1 text-[12.5px] text-muted">
            <MapPin size={12} className="shrink-0" />
            <span className="truncate">{f.address || 'manzil ko‘rsatilmagan'}</span>
          </p>
        </div>
      </div>

      <div className="rounded-2xl bg-surface-2 p-3">
        <p className="text-[11px] font-bold uppercase tracking-wide text-faint">Egasi</p>
        {f.owner ? (
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 break-words text-[14px] font-semibold text-ink">{f.owner.fullName}</p>
            <a href={`tel:${f.owner.phone}`} className="flex items-center gap-1.5 text-[13px] font-semibold text-primary">
              <Phone size={13} /> {f.owner.phone}
            </a>
          </div>
        ) : (
          <p className="mt-1 text-[13px] text-warn">Egasi biriktirilmagan</p>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl border border-line p-2">
          <p className="num text-[16px] font-bold text-ink">{fmtNum(f.animals)}</p>
          <p className="text-[11px] text-muted">bosh mol</p>
        </div>
        <div className="rounded-xl border border-line p-2">
          <p className="num text-[16px] font-bold text-ink">{f.members}</p>
          <p className="text-[11px] text-muted">a’zo</p>
        </div>
        <div className="rounded-xl border border-line p-2">
          <p className="num text-[13px] font-bold leading-[24px] text-ink">{fmtDateShort(f.createdAt.slice(0, 10))} {f.createdAt.slice(0, 4)}</p>
          <p className="text-[11px] text-muted">ochilgan</p>
        </div>
      </div>
      {f.note && <p className="rounded-xl bg-info-soft px-3 py-2 text-[12.5px] text-info">{f.note}</p>}

      <div className="mt-auto flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" icon={<Pencil size={14} />} onClick={onEdit}>
          Tahrirlash
        </Button>
        {f.owner && (
          <Button size="sm" variant="secondary" icon={<KeyRound size={14} />} onClick={onReset}>
            Parol
          </Button>
        )}
        <Button size="sm" variant={f.active ? 'secondary' : 'soft'} loading={busy} icon={f.active ? <Pause size={14} /> : <Play size={14} />} onClick={toggle}>
          {f.active ? 'To‘xtatish' : 'Faollashtirish'}
        </Button>
        {!f.active && (
          <ConfirmButton
            confirmText="Butunlay o‘chirilsinmi?"
            onConfirm={async () => {
              if (!token) return
              try {
                await backend.adminDeleteFarm(token, f.farmId)
                toast('Ferma va uning barcha ma’lumoti o‘chirildi')
                onChanged()
              } catch (e) {
                toast(e instanceof Error ? e.message : 'Xatolik', 'danger')
              }
            }}
          >
            <Trash2 size={14} /> O‘chirish
          </ConfirmButton>
        )}
      </div>
    </Card>
  )
}

export default function Admin() {
  const { token, user, logout } = useAuth()
  const [farms, setFarms] = useState<AdminFarm[] | null>(null)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | 'active' | 'paused'>('all')
  const [create, setCreate] = useState(false)
  const [edit, setEdit] = useState<AdminFarm | null>(null)
  const [reset, setReset] = useState<AdminFarm | null>(null)
  const [creds, setCreds] = useState<Creds | null>(null)

  const load = useCallback(async () => {
    if (!token) return
    try {
      setFarms(await backend.adminFarms(token))
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Xatolik', 'danger')
      setFarms([])
    }
  }, [token])
  useEffect(() => {
    load()
  }, [load])

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (farms ?? []).filter(
      (f) =>
        (filter === 'all' || (filter === 'active' ? f.active : !f.active)) &&
        (!s || [f.name, f.address, f.owner?.fullName, f.owner?.phone, f.note].some((x) => x?.toLowerCase().includes(s))),
    )
  }, [farms, q, filter])

  const active = (farms ?? []).filter((f) => f.active).length
  const animals = (farms ?? []).reduce((s, f) => s + f.animals, 0)
  const people = (farms ?? []).reduce((s, f) => s + f.members, 0)

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-3 px-3 sm:px-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-accent to-[#b98410]">
            <svg viewBox="0 0 32 32" className="h-6 w-6">
              <path d="M4 10c0-3.3 2.7-6 6-6h12c3.3 0 6 2.7 6 6v6c0 2-1 3.8-2.7 4.9L14 28.5c-1.3.9-3 0-3-1.6V21H10c-3.3 0-6-2.7-6-6v-5z" fill="#1b1404" opacity="0.9" />
            </svg>
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[16px] font-extrabold leading-tight text-ink">Chorva · Admin</p>
            <p className="truncate text-[11.5px] text-muted">{user?.fullName}</p>
          </div>
          <ThemeToggle />
          <Button variant="secondary" icon={<LogOut size={15} />} onClick={logout} aria-label="Chiqish">
            <span className="hidden sm:inline">Chiqish</span>
          </Button>
        </div>
      </header>

      <main className="animate-rise mx-auto w-full max-w-[1200px] px-3 pb-16 pt-5 sm:px-5">
        <PageHeader
          title="Fermalar boshqaruvi"
          sub="Yangi ferma oching, egasiga kirish ma’lumotini bering, kerak bo‘lsa to‘xtating"
          icon={<Icon3D name="office" size={42} />}
          actions={
            <Button icon={<Plus size={16} />} onClick={() => setCreate(true)}>
              Yangi ferma ochish
            </Button>
          }
        />

        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Fermalar" value={farms?.length ?? '—'} sub={`${active} ta faol`} icon={<Icon3D name="barn" size={28} />} />
          <Stat label="To‘xtatilgan" value={farms ? farms.length - active : '—'} tone={farms && farms.length - active ? 'danger' : undefined} icon={<Icon3D name="hourglass" size={28} />} />
          <Stat label="Jami bosh mol" value={fmtNum(animals)} icon={<Icon3D name="cow" size={28} />} />
          <Stat label="Foydalanuvchilar" value={people} sub="egalar va xodimlar" icon={<Icon3D name="people" size={28} />} />
        </div>

        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchBox value={q} onChange={setQ} placeholder="Ferma, egasi, telefon…" className="sm:max-w-sm sm:flex-1" />
          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'Hammasi' },
              { value: 'active', label: 'Faol' },
              { value: 'paused', label: 'To‘xtatilgan' },
            ]}
          />
        </div>

        {!farms ? (
          <Spinner />
        ) : list.length ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {list.map((f) => (
              <FarmCard key={f.farmId} f={f} onEdit={() => setEdit(f)} onReset={() => setReset(f)} onChanged={load} />
            ))}
          </div>
        ) : (
          <Card>
            <Empty
              icon={<Users size={28} className="text-faint" />}
              title={farms.length ? 'Hech narsa topilmadi' : 'Hali ferma ochilmagan'}
              text={farms.length ? 'Qidiruvni o‘zgartirib ko‘ring' : 'Birinchi fermani oching va egasiga kirish ma’lumotini yuboring'}
              action={
                !farms.length && (
                  <Button icon={<Plus size={16} />} onClick={() => setCreate(true)}>
                    Yangi ferma ochish
                  </Button>
                )
              }
            />
          </Card>
        )}
      </main>

      <CreateFarm
        open={create}
        onClose={() => setCreate(false)}
        onDone={(_f, c) => {
          setCreate(false)
          setCreds(c)
          load()
        }}
      />
      {edit && (
        <EditFarm
          farm={edit}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null)
            load()
          }}
        />
      )}
      {reset && (
        <ResetPassword
          farm={reset}
          onClose={() => setReset(null)}
          onDone={(c) => {
            setReset(null)
            setCreds(c)
          }}
        />
      )}
      {creds && <CredsCard c={creds} onClose={() => setCreds(null)} />}
    </div>
  )
}
