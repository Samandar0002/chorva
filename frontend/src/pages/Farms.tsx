import { useNavigate } from 'react-router-dom'
import { Building2, Check, MapPin, PauseCircle } from 'lucide-react'
import { useAuth } from '../context/app'
import { ROLE_LABEL } from '../lib/types'
import { Badge, Button, Card, Icon3D, PageHeader } from '../components/ui'

export default function Farms() {
  const { farms, farm, selectFarm } = useAuth()
  const nav = useNavigate()
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Fermalar" sub="Siz a’zo bo‘lgan fermalar" icon={<Icon3D name="barn" size={42} />} />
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
                  <MapPin size={12} className="shrink-0" /> <span className="truncate">{f.address ?? 'manzil ko‘rsatilmagan'}</span>
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <Badge tone={f.role === 'ADMIN' ? 'ok' : 'info'}>{ROLE_LABEL[f.role]}</Badge>
                  {f.active === false && <Badge tone="danger">To‘xtatilgan</Badge>}
                </div>
              </div>
            </div>
            {f.active === false ? (
              <Button variant="secondary" icon={<PauseCircle size={15} />} disabled>
                Administrator to‘xtatgan
              </Button>
            ) : f.farmId === farm?.farmId ? (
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
      <Card className="flex items-start gap-3 bg-surface-2">
        <Icon3D name="office" size={30} />
        <p className="text-[13px] leading-relaxed text-muted">
          <span className="font-semibold text-ink">Yana ferma kerakmi?</span> Yangi fermalarni tizim administratori ochib beradi. Ochilgandan keyin u shu ro‘yxatda paydo bo‘ladi, xodimlarni esa “Jamoa” bo‘limidan o‘zingiz qo‘shasiz.
        </p>
      </Card>
    </div>
  )
}
