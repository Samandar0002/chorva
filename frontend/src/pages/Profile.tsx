import { useState } from 'react'
import { Save, KeyRound } from 'lucide-react'
import { useAuth } from '../context/app'
import { backend } from '../lib/backend'
import { ROLE_LABEL, type Profile } from '../lib/types'
import { Avatar, Button, Card, Field, Icon3D, Input, NumberInput, PageHeader, SectionTitle, Textarea, toast } from '../components/ui'
import { PhotoPicker } from '../components/animals'

export default function ProfilePage() {
  const { user, token, setUser, farms, role } = useAuth()
  const [fullName, setFullName] = useState(user?.fullName ?? '')
  const [p, setP] = useState<Profile>(user?.profile ?? {})
  const [busy, setBusy] = useState(false)
  const [pw, setPw] = useState({ old: '', next: '' })
  if (!user) return null
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Profilim" sub={`${ROLE_LABEL[role]} · ${user.phone}`} icon={<Icon3D name={role === 'VETERINAR' ? 'vet' : role === 'BUXGALTER' ? 'office' : 'farmer'} size={42} />} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_1fr]">
        <Card className="flex flex-col items-center gap-3 text-center">
          <Avatar name={fullName} photo={p.photo} size={112} />
          <div>
            <p className="text-[18px] font-bold text-ink">{fullName}</p>
            <p className="text-[13px] text-muted">{p.specialization ?? ROLE_LABEL[role]}</p>
          </div>
          <div className="w-full">
            <PhotoPicker value={p.photo} onChange={(v) => setP({ ...p, photo: v })} label="Profil rasmi" aspect="aspect-square" small />
          </div>
          <div className="w-full text-left">
            <p className="mb-1 text-[12px] font-semibold text-muted">Biriktirilgan fermalar</p>
            <ul className="flex flex-col gap-1 text-[13px]">
              {farms.map((f) => (
                <li key={f.farmId} className="rounded-lg bg-surface-2 px-2.5 py-1.5">
                  {f.farmName} <span className="text-faint">· {ROLE_LABEL[f.role]}</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>
        <div className="flex flex-col gap-4">
          <Card>
            <SectionTitle title="Ma’lumotlarim" />
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Field label="Ism familiya">
                <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </Field>
              <Field label="Mutaxassislik / lavozim">
                <Input value={p.specialization ?? ''} onChange={(e) => setP({ ...p, specialization: e.target.value || undefined })} placeholder="Veterinar, zootexnik…" />
              </Field>
              <Field label="Tajriba (yil)">
                <NumberInput value={p.experienceYears} onChange={(v) => setP({ ...p, experienceYears: v === '' ? undefined : v })} />
              </Field>
              <Field label="Hudud">
                <Input value={p.region ?? ''} onChange={(e) => setP({ ...p, region: e.target.value || undefined })} />
              </Field>
              <Field label="Litsenziya / guvohnoma">
                <Input value={p.license ?? ''} onChange={(e) => setP({ ...p, license: e.target.value || undefined })} />
              </Field>
            </div>
            <Field label="O‘zim haqimda" className="mt-3.5">
              <Textarea value={p.bio ?? ''} onChange={(e) => setP({ ...p, bio: e.target.value || undefined })} />
            </Field>
            <Button
              className="mt-4"
              loading={busy}
              icon={<Save size={15} />}
              onClick={async () => {
                if (!token) return
                setBusy(true)
                try {
                  setUser(await backend.updateProfile(token, { fullName, profile: p }))
                  toast('Profil saqlandi')
                } catch (e) {
                  toast(e instanceof Error ? e.message : 'Xatolik', 'danger')
                } finally {
                  setBusy(false)
                }
              }}
            >
              Saqlash
            </Button>
          </Card>
          <Card>
            <SectionTitle title="Parolni o‘zgartirish" icon={<KeyRound size={18} className="text-muted" />} />
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Field label="Joriy parol">
                <Input type="password" value={pw.old} onChange={(e) => setPw({ ...pw, old: e.target.value })} autoComplete="current-password" />
              </Field>
              <Field label="Yangi parol">
                <Input type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" />
              </Field>
            </div>
            <Button
              className="mt-4"
              variant="secondary"
              onClick={async () => {
                if (!token) return
                try {
                  await backend.changePassword(token, pw.old, pw.next)
                  setPw({ old: '', next: '' })
                  toast('Parol o‘zgartirildi')
                } catch (e) {
                  toast(e instanceof Error ? e.message : 'Xatolik', 'danger')
                }
              }}
            >
              O‘zgartirish
            </Button>
          </Card>
        </div>
      </div>
    </div>
  )
}
