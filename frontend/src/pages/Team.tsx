import { useState } from 'react'
import { Phone, Plus, UserMinus } from 'lucide-react'
import { useAuth, useData } from '../context/app'
import { backend } from '../lib/backend'
import { ROLE_LABEL, type Role } from '../lib/types'
import { Avatar, Badge, Button, Card, ConfirmButton, Empty, Field, Icon3D, Input, Modal, NumberInput, PageHeader, Select, Spinner, Textarea, toast } from '../components/ui'

const ROLE_TEXT: Record<Role, string> = {
  ADMIN: 'Hammasini ko‘radi va boshqaradi',
  VETERINAR: 'Hayvonlar, sog‘liq, urug‘lantirish, vazn, sut. Moliyani ko‘rmaydi',
  XODIM: 'Sut, vazn kiritadi, omborni tuzatadi. Moliyani ko‘rmaydi',
  BUXGALTER: 'Kirim-chiqim, yem xaridlari, hisobotlar',
}

export default function Team() {
  const { members, reloadMembers, loading } = useData()
  const { token, farm, role, user } = useAuth()
  const [adding, setAdding] = useState(false)
  if (loading) return <Spinner />
  const isAdmin = role === 'ADMIN'

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Jamoa"
        sub={`${farm?.farmName} — ${members.length} kishi`}
        icon={<Icon3D name="people" size={42} />}
        actions={
          isAdmin && (
            <Button icon={<Plus size={16} />} onClick={() => setAdding(true)}>
              Odam qo‘shish
            </Button>
          )
        }
      />
      {isAdmin && (
        <Card className="bg-info-soft/50">
          <p className="text-[13px] text-ink">
            Veterinar, sog‘uvchi yoki buxgalter uchun shu yerda <b>profil oching</b>: telefon raqami va parolini bering — ular o‘z telefonidan kirib, faqat o‘z vazifasiga tegishli bo‘limlarni ko‘radi. Bitta veterinarni bir nechta fermaga biriktirish mumkin (xuddi shu telefon raqami bilan qo‘shing).
          </p>
        </Card>
      )}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {members.map((m) => (
          <Card key={m.userId} className="flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <Avatar name={m.fullName} photo={m.profile?.photo} size={52} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15.5px] font-bold text-ink">
                  {m.fullName} {m.userId === user?.id && <span className="text-[12px] font-medium text-faint">(siz)</span>}
                </p>
                <Badge tone={m.role === 'ADMIN' ? 'ok' : m.role === 'VETERINAR' ? 'info' : m.role === 'BUXGALTER' ? 'warn' : 'muted'}>{ROLE_LABEL[m.role]}</Badge>
                {m.profile?.specialization && <p className="mt-1 text-[12.5px] text-muted">{m.profile.specialization}</p>}
              </div>
            </div>
            <div className="flex flex-col gap-1 text-[12.5px] text-muted">
              <a href={`tel:${m.phone}`} className="flex items-center gap-1.5 font-semibold text-primary">
                <Phone size={13} /> {m.phone}
              </a>
              {m.profile?.experienceYears ? <span>{m.profile.experienceYears} yil tajriba</span> : null}
              {m.profile?.region && <span>{m.profile.region}</span>}
              {m.profile?.license && <span>Litsenziya: {m.profile.license}</span>}
              {m.profile?.bio && <p className="mt-1 rounded-xl bg-surface-2 p-2.5 text-[12.5px]">{m.profile.bio}</p>}
            </div>
            {isAdmin && m.userId !== user?.id && token && farm && (
              <div className="mt-auto flex items-center gap-2 border-t border-line pt-3">
                <Select
                  value={m.role}
                  onChange={async (e) => {
                    try {
                      await backend.updateMember(token, farm.farmId, m.userId, e.target.value as Role)
                      await reloadMembers()
                      toast('Rol o‘zgartirildi')
                    } catch (err) {
                      toast(err instanceof Error ? err.message : 'Xatolik', 'danger')
                    }
                  }}
                  className="!h-9 !py-1 text-[13px]"
                >
                  {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
                </Select>
                <ConfirmButton
                  onConfirm={async () => {
                    try {
                      await backend.removeMember(token, farm.farmId, m.userId)
                      await reloadMembers()
                      toast('Fermadan olib tashlandi')
                    } catch (err) {
                      toast(err instanceof Error ? err.message : 'Xatolik', 'danger')
                    }
                  }}
                  confirmText="Olib tashlash?"
                >
                  <UserMinus size={15} />
                </ConfirmButton>
              </div>
            )}
          </Card>
        ))}
      </div>
      {members.length === 0 && <Empty title="Jamoa ro‘yxati yuklanmadi" />}

      <Card>
        <p className="mb-2 text-[13px] font-bold text-ink">Rollar va huquqlar</p>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
            <li key={r} className="rounded-xl bg-surface-2 p-3 text-[12.5px]">
              <b className="text-ink">{ROLE_LABEL[r]}:</b> <span className="text-muted">{ROLE_TEXT[r]}</span>
            </li>
          ))}
        </ul>
      </Card>

      <AddMember open={adding} onClose={() => setAdding(false)} onDone={reloadMembers} />
    </div>
  )
}

function AddMember({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => Promise<void> }) {
  const { token, farm } = useAuth()
  const [f, setF] = useState({ fullName: '', phone: '+998', password: '', role: 'VETERINAR' as Role, specialization: '', experienceYears: '' as number | '', region: '', license: '', bio: '' })
  const [busy, setBusy] = useState(false)
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Jamoaga odam qo‘shish"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button
            loading={busy}
            onClick={async () => {
              if (!token || !farm) return
              if (!f.fullName.trim() || f.phone.replace(/\D/g, '').length < 9) return toast('Ism va telefonni to‘liq kiriting', 'danger')
              setBusy(true)
              try {
                await backend.addMember(token, farm.farmId, {
                  fullName: f.fullName,
                  phone: f.phone,
                  password: f.password,
                  role: f.role,
                  profile: { specialization: f.specialization || undefined, experienceYears: f.experienceYears || undefined, region: f.region || undefined, license: f.license || undefined, bio: f.bio || undefined },
                })
                await onDone()
                toast(`${f.fullName} qo‘shildi. Kirish: ${f.phone}`)
                onClose()
                setF({ fullName: '', phone: '+998', password: '', role: 'VETERINAR', specialization: '', experienceYears: '', region: '', license: '', bio: '' })
              } catch (err) {
                toast(err instanceof Error ? err.message : 'Xatolik', 'danger')
              } finally {
                setBusy(false)
              }
            }}
          >
            Qo‘shish va profil ochish
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <Field label="Ism familiya" required>
          <Input value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} />
        </Field>
        <Field label="Roli">
          <Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>
            {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Telefon raqami (login)" required>
          <Input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        </Field>
        <Field label="Parol" hint="Agar bu odamning hisobi bo‘lsa, bo‘sh qoldiring">
          <Input value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} placeholder="kamida 6 belgi" />
        </Field>
        <Field label="Mutaxassisligi">
          <Input value={f.specialization} onChange={(e) => setF({ ...f, specialization: e.target.value })} placeholder="Veterinar-reproduktolog" />
        </Field>
        <Field label="Tajribasi (yil)">
          <NumberInput value={f.experienceYears} onChange={(v) => setF({ ...f, experienceYears: v })} />
        </Field>
        <Field label="Hudud">
          <Input value={f.region} onChange={(e) => setF({ ...f, region: e.target.value })} />
        </Field>
        <Field label="Litsenziya / guvohnoma">
          <Input value={f.license} onChange={(e) => setF({ ...f, license: e.target.value })} />
        </Field>
      </div>
      <Field label="Qisqacha" className="mt-3.5">
        <Textarea value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} />
      </Field>
    </Modal>
  )
}
