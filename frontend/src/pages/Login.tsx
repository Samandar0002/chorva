import { useState, type FormEvent } from 'react'
import { useAuth, useTheme, LOCAL_MODE } from '../context/app'
import { DEMO_ACCOUNTS } from '../lib/seed'
import { Button, Field, Input, Segmented, Icon3D } from '../components/ui'
import { Moon, Sun } from 'lucide-react'
import { EMBEDDED_PHOTOS } from '../lib/embeddedPhotos'

export default function Login() {
  const { login, register } = useAuth()
  const { dark, setPref } = useTheme()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [phone, setPhone] = useState('+998')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [farmName, setFarmName] = useState('')
  const [address, setAddress] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    try {
      if (mode === 'login') await login(phone, password)
      else await register({ fullName, phone, password, farmName, address: address || undefined })
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Xatolik')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-sidebar p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-accent to-[#b98410]">
            <svg viewBox="0 0 32 32" className="h-6 w-6">
              <path d="M4 10c0-3.3 2.7-6 6-6h12c3.3 0 6 2.7 6 6v6c0 2-1 3.8-2.7 4.9L14 28.5c-1.3.9-3 0-3-1.6V21H10c-3.3 0-6-2.7-6-6v-5z" fill="#1b1404" opacity="0.9" />
            </svg>
          </span>
          <p className="text-xl font-extrabold">Chorva</p>
        </div>
        <div className="relative z-10 max-w-lg">
          <h1 className="text-[42px] font-extrabold leading-[1.05] tracking-tight">
            Fermangizdagi har bir bosh mol —<span className="text-accent"> raqamda va nazoratda.</span>
          </h1>
          <ul className="mt-7 grid grid-cols-2 gap-3 text-[14px] text-sidebar-text/85">
            {[
              ['cow', 'Sigir, buqa, buzoq hisobi'],
              ['milk', 'Kunlik sut va sog‘in'],
              ['hay', 'Ombor va ratsion'],
              ['money', 'Kirim-chiqim, foyda'],
              ['syringe', 'Veterinar va emlash'],
              ['robot', 'AI taxminlar'],
            ].map(([i, t]) => (
              <li key={t} className="flex items-center gap-2.5 rounded-2xl bg-white/6 p-3">
                <Icon3D name={i as 'cow'} size={30} />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative z-10 flex gap-3">
          {[EMBEDDED_PHOTOS.cow, EMBEDDED_PHOTOS.bull, EMBEDDED_PHOTOS.calf].map((p, i) => (
            <img key={i} src={p} alt="" className="h-24 w-32 rounded-2xl object-cover opacity-90 ring-1 ring-white/10" />
          ))}
        </div>
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-primary/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-96 w-96 rounded-full bg-accent/10 blur-3xl" />
      </div>

      <div className="relative flex items-center justify-center p-5 sm:p-8">
        <button onClick={() => setPref(dark ? 'light' : 'dark')} className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface text-muted" aria-label="Mavzu">
          {dark ? <Sun size={17} /> : <Moon size={17} />}
        </button>
        <div className="w-full max-w-[420px]">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <Icon3D name="cow" size={44} />
            <div>
              <p className="text-2xl font-extrabold text-ink">Chorva</p>
              <p className="text-sm text-muted">ferma boshqaruv tizimi</p>
            </div>
          </div>
          <h2 className="text-[26px] font-extrabold tracking-tight text-ink">{mode === 'login' ? 'Xush kelibsiz' : 'Fermangizni oching'}</h2>
          <p className="mt-1 text-[14px] text-muted">{mode === 'login' ? 'Telefon raqam va parol bilan kiring' : 'Bir daqiqada ro‘yxatdan o‘ting — bepul'}</p>

          <Segmented
            className="mt-5"
            value={mode}
            onChange={(m) => {
              setMode(m)
              setErr(null)
            }}
            options={[
              { value: 'login', label: 'Kirish' },
              { value: 'register', label: 'Yangi ferma' },
            ]}
          />

          <form onSubmit={submit} className="mt-5 flex flex-col gap-3.5">
            {mode === 'register' && (
              <>
                <Field label="Ism familiyangiz" required>
                  <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required autoComplete="name" />
                </Field>
                <Field label="Ferma nomi" required>
                  <Input value={farmName} onChange={(e) => setFarmName(e.target.value)} placeholder="Karimov fermer xo‘jaligi" required />
                </Field>
                <Field label="Manzil">
                  <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Viloyat, tuman" />
                </Field>
              </>
            )}
            <Field label="Telefon raqam" required>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" required />
            </Field>
            <Field label="Parol" required hint={mode === 'register' ? 'Kamida 6 belgi' : undefined}>
              <Input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required />
            </Field>
            {err && <p className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger">{err}</p>}
            <Button type="submit" size="lg" loading={busy} className="mt-1">
              {mode === 'login' ? 'Kirish' : 'Fermani ochish'}
            </Button>
          </form>

          {mode === 'login' && LOCAL_MODE && (
            <div className="mt-6 rounded-2xl border border-line bg-surface p-4">
              <p className="text-[12.5px] font-semibold text-muted">Sinab ko‘rish uchun demo hisoblar</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {DEMO_ACCOUNTS.map((d) => (
                  <button
                    key={d.phone}
                    type="button"
                    onClick={() => {
                      setPhone(d.phone)
                      setPassword(d.password)
                    }}
                    className="rounded-full border border-line-strong bg-surface-2 px-3 py-1.5 text-[12.5px] font-semibold text-ink hover:border-primary hover:text-primary"
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-[11.5px] leading-relaxed text-faint">Bu versiyada ma’lumotlar shu qurilmada (brauzerda) saqlanadi. O‘z fermangiz uchun “Yangi ferma” orqali ro‘yxatdan o‘ting.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
