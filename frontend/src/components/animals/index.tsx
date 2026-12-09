import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Camera, ImagePlus, Loader2, MapPin, Scale, Trash2 } from 'lucide-react'
import type { Animal, AnimalType, FarmData } from '../../lib/types'
import { samplePhoto } from '../../lib/photos'
import { compressImage } from '../../lib/image'
import { ageLabel, fmtNum } from '../../lib/format'
import { animalLabel, currentWeight, reproStatus, TYPE_LABEL } from '../../lib/calc'
import { Badge, cx, Select, toast } from '../ui'
import { CattleIllustration } from './CattleIllustration'

export const HEALTH_LABEL: Record<Animal['health'], { label: string; tone: 'ok' | 'info' | 'warn' | 'danger' }> = {
  healthy: { label: 'Sog‘lom', tone: 'ok' },
  observation: { label: 'Kuzatuvda', tone: 'warn' },
  treatment: { label: 'Davolanmoqda', tone: 'danger' },
  sick: { label: 'Kasal', tone: 'danger' },
}

export const STATUS_LABEL: Record<Animal['status'], string> = { active: 'Fermada', sold: 'Sotilgan', dead: 'Nobud bo‘lgan', slaughtered: 'So‘yilgan' }

const SPECIES_FOR: Record<AnimalType, 'sigir' | 'buqa' | 'buzoq'> = { cow: 'sigir', heifer: 'sigir', bull: 'buqa', calf: 'buzoq' }

export function AnimalPhoto({ animal, className, credit }: { animal: Pick<Animal, 'id' | 'type' | 'breed' | 'photo'>; className?: string; credit?: boolean }) {
  const sample = samplePhoto(animal.type, animal.breed ?? '', animal.id)
  const [stage, setStage] = useState(0)
  const src = animal.photo ?? (stage === 0 ? sample.url : sample.fallback)
  if (stage >= 2) {
    return (
      <div className={cx('grid place-items-center bg-primary-soft text-primary', className)}>
        <CattleIllustration species={SPECIES_FOR[animal.type]} className="h-1/2 w-1/2" />
      </div>
    )
  }
  return (
    <div className={cx('relative overflow-hidden bg-surface-3', className)}>
      <img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setStage((s) => (animal.photo ? 2 : s + 1))}
        className="h-full w-full object-cover"
      />
      {credit && !animal.photo && (
        <span className="absolute bottom-1.5 left-1.5 rounded-md bg-black/45 px-1.5 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur-sm">Namuna rasm</span>
      )}
    </div>
  )
}

export function PhotoPicker({ value, onChange, label = 'Rasm', aspect = 'aspect-[4/3]', small }: { value?: string; onChange: (v: string | undefined) => void; label?: string; aspect?: string; small?: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  const cam = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  async function pick(f?: File) {
    if (!f) return
    setBusy(true)
    try {
      onChange(await compressImage(f))
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Rasm yuklanmadi', 'danger')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[12.5px] font-semibold text-muted">{label}</span>
      <div
        className={cx('group relative overflow-hidden rounded-2xl border-2 border-dashed border-line-strong bg-surface-2 transition-colors', !value && 'hover:border-primary', small ? 'aspect-[3/2] max-w-[220px]' : aspect)}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          pick(e.dataTransfer.files?.[0])
        }}
      >
        {value ? (
          <>
            <img src={value} alt="" className="h-full w-full object-cover" />
            <div className="absolute inset-x-0 bottom-0 flex justify-end gap-2 bg-gradient-to-t from-black/60 to-transparent p-2.5">
              <button type="button" onClick={() => ref.current?.click()} className="rounded-lg bg-white/90 px-2.5 py-1.5 text-xs font-semibold text-gray-900 shadow">
                Almashtirish
              </button>
              <button type="button" onClick={() => onChange(undefined)} className="grid h-8 w-8 place-items-center rounded-lg bg-white/90 text-red-600 shadow" aria-label="O‘chirish">
                <Trash2 size={15} />
              </button>
            </div>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center">
            {busy ? <Loader2 className="animate-spin text-primary" /> : <ImagePlus className="text-faint" size={26} />}
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => cam.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-fg">
                <Camera size={14} /> Suratga olish
              </button>
              <button type="button" onClick={() => ref.current?.click()} className="rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink">
                Galereyadan
              </button>
            </div>
            <span className="text-[11px] text-faint">JPG/PNG, avtomatik siqiladi</span>
          </div>
        )}
        {busy && value && (
          <div className="absolute inset-0 grid place-items-center bg-black/30">
            <Loader2 className="animate-spin text-white" />
          </div>
        )}
      </div>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0] ?? undefined).finally(() => (e.target.value = ''))} />
      <input ref={cam} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => pick(e.target.files?.[0] ?? undefined).finally(() => (e.target.value = ''))} />
    </div>
  )
}

export function EarTag({ tag }: { tag: string }) {
  return <span className="ear-tag">{tag}</span>
}

export function AnimalCard({ animal, data, extra }: { animal: Animal; data: FarmData; extra?: ReactNode }) {
  const w = currentWeight(data, animal)
  const h = HEALTH_LABEL[animal.health]
  const rs = reproStatus(data, animal)
  return (
    <Link to={`/hayvonlar/${animal.id}`} className="card group flex min-w-0 flex-col overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.99]">
      <div className="relative">
        <AnimalPhoto animal={animal} className="aspect-[4/3] w-full transition-transform duration-500 group-hover:scale-[1.03]" />
        <div className="absolute left-2 top-2">
          <EarTag tag={animal.tagNo} />
        </div>
        {animal.status !== 'active' && (
          <div className="absolute right-2 top-2">
            <Badge tone="muted" className="bg-black/60 text-white">{STATUS_LABEL[animal.status]}</Badge>
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-3 pb-2.5 pt-10">
          <p className="truncate text-[16px] font-bold leading-tight text-white">{animal.name ?? `${TYPE_LABEL[animal.type]} ${animal.tagNo}`}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            <Badge tone={h.tone} className="bg-white/90 dark:bg-white/90">{h.label}</Badge>
            {rs.label !== '—' && <Badge tone={rs.tone} className="bg-white/90 dark:bg-white/90">{rs.label}</Badge>}
          </div>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <p className="truncate text-[12.5px] text-muted">
          {TYPE_LABEL[animal.type]} · {animal.breed} · {ageLabel(animal.birthDate)}
        </p>
        <div className="mt-auto flex items-center justify-between gap-2 text-[12.5px]">
          <span className="inline-flex shrink-0 items-center gap-1 font-bold text-ink">
            <Scale size={13} className="text-primary" />
            {w ? `${fmtNum(w)} kg` : '—'}
          </span>
          <span className="inline-flex min-w-0 items-center gap-1 text-faint">
            <MapPin size={12} className="shrink-0" />
            <span className="truncate">{animal.group ?? '—'}</span>
          </span>
        </div>
        {extra}
      </div>
    </Link>
  )
}

export function AnimalSelect({
  animals,
  value,
  onChange,
  placeholder = 'Hayvonni tanlang',
  required,
}: {
  animals: Animal[]
  value?: string
  onChange: (id: string) => void
  placeholder?: string
  required?: boolean
}) {
  const sorted = [...animals].sort((a, b) => a.tagNo.localeCompare(b.tagNo))
  return (
    <Select value={value ?? ''} onChange={(e) => onChange(e.target.value)} required={required}>
      <option value="">{placeholder}</option>
      {sorted.map((a) => (
        <option key={a.id} value={a.id}>
          {animalLabel(a)} — {TYPE_LABEL[a.type]}
        </option>
      ))}
    </Select>
  )
}

export function AnimalMini({ animal, sub, right }: { animal?: Animal; sub?: ReactNode; right?: ReactNode }) {
  if (!animal) return <span className="text-muted">—</span>
  return (
    <Link to={`/hayvonlar/${animal.id}`} className="flex min-w-0 items-center gap-2.5 rounded-xl py-1 hover:opacity-90">
      <AnimalPhoto animal={animal} className="h-10 w-10 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-semibold text-ink">{animal.name ?? TYPE_LABEL[animal.type]} <span className="font-mono text-[11.5px] font-medium text-faint">{animal.tagNo}</span></p>
        {sub && <p className="truncate text-[12px] text-muted">{sub}</p>}
      </div>
      {right}
    </Link>
  )
}

export { CattleIllustration }
