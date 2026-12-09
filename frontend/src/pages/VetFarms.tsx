import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, MapPin } from 'lucide-react'
import { useAuth } from '../context/app'
import { backend } from '../lib/backend'
import type { FarmData, FarmRef } from '../lib/types'
import { activeAnimals, alerts, herdCounts } from '../lib/calc'
import { Avatar, Badge, Button, Card, Empty, Icon3D, PageHeader, Spinner, cx, toneClass } from '../components/ui'
import { ROLE_LABEL } from '../lib/types'

export default function VetFarms() {
  const { token, farms, user, selectFarm } = useAuth()
  const nav = useNavigate()
  const [loaded, setLoaded] = useState<Record<string, FarmData | null>>({})

  useEffect(() => {
    if (!token) return
    let cancel = false
    ;(async () => {
      for (const f of farms) {
        try {
          const d = await backend.loadFarm(token, f.farmId)
          if (!cancel) setLoaded((x) => ({ ...x, [f.farmId]: d }))
        } catch {
          if (!cancel) setLoaded((x) => ({ ...x, [f.farmId]: null }))
        }
      }
    })()
    return () => {
      cancel = true
    }
  }, [token, farms])

  const p = user?.profile
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Mening fermalarim" sub="Sizga biriktirilgan barcha fermalar holati" icon={<Icon3D name="vet" size={42} />} />
      <Card className="flex flex-wrap items-center gap-4">
        <Avatar name={user?.fullName ?? ''} photo={p?.photo} size={64} />
        <div className="min-w-0 flex-1">
          <p className="text-[18px] font-bold text-ink">{user?.fullName}</p>
          <p className="text-[13px] text-muted">{p?.specialization ?? 'Veterinar'}{p?.experienceYears ? ` · ${p.experienceYears} yil tajriba` : ''}</p>
          <p className="text-[12.5px] text-faint">{[p?.region, p?.license && `Litsenziya: ${p.license}`, user?.phone].filter(Boolean).join(' · ')}</p>
        </div>
        <Button variant="secondary" onClick={() => nav('/profil')}>
          Profilni tahrirlash
        </Button>
      </Card>
      {farms.length === 0 && <Empty title="Sizga hali ferma biriktirilmagan" />}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {farms.map((f: FarmRef) => {
          const d = loaded[f.farmId]
          if (d === undefined)
            return (
              <Card key={f.farmId}>
                <Spinner label={`${f.farmName} yuklanmoqda…`} />
              </Card>
            )
          if (d === null)
            return (
              <Card key={f.farmId}>
                <p className="font-semibold text-ink">{f.farmName}</p>
                <p className="text-sm text-danger">Ma’lumot yuklanmadi</p>
              </Card>
            )
          const h = herdCounts(d)
          const sick = activeAnimals(d).filter((a) => a.health !== 'healthy')
          const al = alerts(d).filter((a) => !a.link?.startsWith('/ombor'))
          return (
            <Card key={f.farmId} className="flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Icon3D name="barn" size={40} />
                  <div>
                    <p className="text-[16px] font-bold text-ink">{f.farmName}</p>
                    <p className="flex items-center gap-1 text-[12.5px] text-muted">
                      <MapPin size={12} /> {f.address ?? '—'} · {ROLE_LABEL[f.role]}
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  icon={<ArrowRight size={14} />}
                  onClick={() => {
                    selectFarm(f.farmId)
                    nav('/veterinariya')
                  }}
                >
                  Ochish
                </Button>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  ['Jami', h.total],
                  ['Sigir', h.cow],
                  ['Buqa', h.bull],
                  ['Buzoq', h.calf],
                ].map(([k, v]) => (
                  <div key={k as string} className="rounded-xl bg-surface-2 py-2">
                    <p className="num text-[18px] font-bold text-ink">{v}</p>
                    <p className="text-[11px] text-muted">{k}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge tone={sick.length ? 'danger' : 'ok'}>{sick.length ? `${sick.length} ta kasal/kuzatuvda` : 'Hamma sog‘lom'}</Badge>
                <Badge tone={al.length ? 'warn' : 'ok'}>{al.length} ta eslatma</Badge>
              </div>
              {al.length > 0 && (
                <ul className="flex flex-col gap-1.5">
                  {al.slice(0, 5).map((a) => (
                    <li key={a.id} className={cx('rounded-xl px-3 py-2 text-[12.5px] font-semibold', toneClass(a.tone))}>
                      {a.title}
                      {a.detail && <span className="block font-normal opacity-80">{a.detail}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )
        })}
      </div>
    </div>
  )
}
