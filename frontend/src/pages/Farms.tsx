import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Building2, Check, MapPin, Plus } from 'lucide-react'
import { useAuth } from '../context/app'
import { backend } from '../lib/backend'
import { ROLE_LABEL } from '../lib/types'
import { Badge, Button, Card, Field, Icon3D, Input, Modal, PageHeader, toast } from '../components/ui'

export default function Farms() {
  const { farms, farm, selectFarm, token, refresh } = useAuth()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Fermalar"
        sub="Bir hisobda bir nechta fermani yuriting"
        icon={<Icon3D name="barn" size={42} />}
        actions={
          <Button icon={<Plus size={16} />} onClick={() => setOpen(true)}>
            Yangi ferma
          </Button>
        }
      />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {farms.map((f) => (
          <Card key={f.farmId} className="flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
                <Building2 size={22} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[16px] font-bold text-ink">{f.farmName}</p>
                <p className="flex items-center gap-1 text-[12.5px] text-muted">
                  <MapPin size={12} /> {f.address ?? 'manzil ko‘rsatilmagan'}
                </p>
                <Badge tone={f.role === 'ADMIN' ? 'ok' : 'info'} className="mt-1.5">
                  {ROLE_LABEL[f.role]}
                </Badge>
              </div>
            </div>
            {f.farmId === farm?.farmId ? (
              <Button variant="soft" icon={<Check size={15} />} disabled>
                Hozir ochiq
              </Button>
            ) : (
              <Button
                variant="secondary"
                onClick={() => {
                  selectFarm(f.farmId)
                  nav('/')
                }}
              >
                Shu fermaga o‘tish
              </Button>
            )}
          </Card>
        ))}
      </div>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Yangi ferma qo‘shish"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Bekor qilish
            </Button>
            <Button
              loading={busy}
              onClick={async () => {
                if (!token || name.trim().length < 2) return toast('Ferma nomini kiriting', 'danger')
                setBusy(true)
                try {
                  const f = await backend.createFarm(token, name.trim(), address || undefined)
                  await refresh()
                  selectFarm(f.farmId)
                  toast('Ferma yaratildi')
                  setOpen(false)
                  nav('/')
                } catch (err) {
                  toast(err instanceof Error ? err.message : 'Xatolik', 'danger')
                } finally {
                  setBusy(false)
                }
              }}
            >
              Yaratish
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3.5">
          <Field label="Ferma nomi" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Bo‘rdoqi fermasi №2" />
          </Field>
          <Field label="Manzil">
            <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Viloyat, tuman, qishloq" />
          </Field>
          <p className="text-[12.5px] text-muted">Yangi fermada siz egasiz. Keyin “Jamoa” bo‘limidan xodim va veterinarlarni qo‘shasiz.</p>
        </div>
      </Modal>
    </div>
  )
}
