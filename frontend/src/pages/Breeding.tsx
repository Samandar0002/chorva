import { useMemo, useState } from 'react'
import { Plus, Pencil } from 'lucide-react'
import { useData } from '../context/app'
import type { Breeding } from '../lib/types'
import { activeAnimals, animalLabel, breedingsOf, expectedCalving, settingsOf } from '../lib/calc'
import { addDays, daysBetween, fmtDate, fmtDateShort, sum, todayISO } from '../lib/format'
import { downloadCSV } from '../lib/csv'
import { Badge, Button, Card, Empty, ExportButton, Icon3D, PageHeader, SectionTitle, Segmented, Spinner, Stat } from '../components/ui'
import { AnimalMini } from '../components/animals'
import { BreedingForm, CalvingForm } from '../components/forms'

type Tab = 'now' | 'history'

export default function BreedingPage() {
  const { data, loading, can } = useData()
  const s = settingsOf(data)
  const today = todayISO()
  const [tab, setTab] = useState<Tab>('now')
  const [form, setForm] = useState<{ open: boolean; initial?: Breeding }>({ open: false })
  const [calving, setCalving] = useState<Breeding | undefined>()

  const females = useMemo(() => activeAnimals(data).filter((a) => a.sex === 'F' && a.type !== 'calf'), [data])

  const status = useMemo(() => {
    const pregnant: { b: Breeding; due: string }[] = []
    const pending: Breeding[] = []
    const open: { id: string; since?: string; last?: Breeding }[] = []
    for (const a of females) {
      const bs = breedingsOf(data, a.id)
      const last = bs[bs.length - 1]
      if (last && !last.calvingDate && last.result === 'pregnant') pregnant.push({ b: last, due: expectedCalving(last, s) })
      else if (last && !last.calvingDate && last.result === 'pending') pending.push(last)
      else open.push({ id: a.id, since: last?.calvingDate, last })
    }
    return { pregnant: pregnant.sort((a, b) => a.due.localeCompare(b.due)), pending, open }
  }, [females, data, s])

  const stats = useMemo(() => {
    const done = data.breedings.filter((b) => b.result !== 'pending')
    const success = done.filter((b) => b.result === 'pregnant').length
    const daysOpen: number[] = []
    for (const a of females) {
      const bs = breedingsOf(data, a.id)
      for (let i = 1; i < bs.length; i++) {
        const prevCalving = bs.slice(0, i).reverse().find((x) => x.calvingDate)?.calvingDate
        if (prevCalving && bs[i].result === 'pregnant') daysOpen.push(daysBetween(prevCalving, bs[i].date))
      }
    }
    const ai = data.breedings.filter((b) => b.method === 'ai').length
    return { rate: done.length ? success / done.length : 0, daysOpen: daysOpen.length ? sum(daysOpen) / daysOpen.length : undefined, ai, natural: data.breedings.length - ai }
  }, [data, females])

  if (loading) return <Spinner />

  const history = [...data.breedings].sort((a, b) => b.date.localeCompare(a.date))

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Urug‘lantirish"
        sub="Qochirish, bo‘g‘ozlik, tug‘ish va urug‘ kodlari"
        icon={<Icon3D name="dna" size={42} />}
        actions={
          <>
            <ExportButton
              onClick={() =>
                downloadCSV<Breeding>('urugantirish', history, [
                  { key: 'd', label: 'Sana', value: (b) => b.date },
                  { key: 'a', label: 'Sigir', value: (b) => animalLabel(data.animals.find((x) => x.id === b.animalId)) },
                  { key: 'm', label: 'Usul', value: (b) => (b.method === 'ai' ? 'Sun’iy' : 'Buqa orqali') },
                  { key: 'c', label: 'Urug‘ kodi', value: (b) => b.semenCode },
                  { key: 'sb', label: 'Urug‘ zoti', value: (b) => b.semenBreed },
                  { key: 'bull', label: 'Buqa', value: (b) => b.bullName },
                  { key: 'tech', label: 'Texnik', value: (b) => b.technician },
                  { key: 'r', label: 'Natija', value: (b) => (b.calvingDate ? 'Tug‘di' : b.result === 'pregnant' ? 'Bo‘g‘oz' : b.result === 'open' ? 'Bo‘sh' : 'Tekshirilmagan') },
                  { key: 'due', label: 'Kutilgan tug‘ish', value: (b) => (b.result === 'pregnant' ? expectedCalving(b, s) : '') },
                  { key: 'cd', label: 'Tug‘gan sana', value: (b) => b.calvingDate },
                  { key: 'cost', label: 'Narxi', value: (b) => b.cost },
                ])
              }
            />
            {can('breedings') && (
              <Button icon={<Plus size={16} />} onClick={() => setForm({ open: true })}>
                Urug‘lantirish
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Bo‘g‘oz" value={status.pregnant.length} sub={status.pregnant[0] ? `eng yaqini ${fmtDateShort(status.pregnant[0].due)}` : undefined} icon={<Icon3D name="calendar" size={28} />} />
        <Stat label="Tekshiruv kutilmoqda" value={status.pending.length} icon={<Icon3D name="hourglass" size={28} />} />
        <Stat label="Natija foizi" value={`${Math.round(stats.rate * 100)}%`} sub={`${stats.ai} sun’iy · ${stats.natural} tabiiy`} icon={<Icon3D name="chartUp" size={28} />} />
        <Stat label="Tug‘ishdan qochishgacha" value={stats.daysOpen ? `${Math.round(stats.daysOpen)} kun` : '—'} sub="me’yor 60–90 kun" icon={<Icon3D name="dna" size={28} />} />
      </div>

      <Segmented value={tab} onChange={setTab} options={[{ value: 'now', label: 'Hozirgi holat' }, { value: 'history', label: 'Tarix', count: history.length }]} />

      {tab === 'now' ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <Card>
            <SectionTitle title="Bo‘g‘oz sigirlar" sub="Tug‘ish sanasi bo‘yicha" />
            {status.pregnant.length ? (
              <ul className="flex flex-col gap-2">
                {status.pregnant.map(({ b, due }) => {
                  const left = daysBetween(today, due)
                  const cow = data.animals.find((x) => x.id === b.animalId)
                  return (
                    <li key={b.id} className="rounded-2xl border border-line bg-surface-2 p-2.5">
                      <AnimalMini
                        animal={cow}
                        sub={`tug‘ish ${fmtDate(due)} · quruq davr ${fmtDateShort(addDays(due, -s.dryPeriodDays))}`}
                        right={<Badge tone={left <= 14 ? 'danger' : left <= 45 ? 'warn' : 'info'}>{left >= 0 ? `${left} kun` : `${-left} kun o‘tdi`}</Badge>}
                      />
                      {can('animals') && left <= 30 && (
                        <Button size="sm" variant="soft" className="mt-2 w-full" onClick={() => setCalving(b)}>
                          Tug‘di — buzoqni qayd etish
                        </Button>
                      )}
                    </li>
                  )
                })}
              </ul>
            ) : (
              <Empty title="Bo‘g‘oz sigir yo‘q" />
            )}
          </Card>
          <Card>
            <SectionTitle title="Tekshirish kerak" sub="Urug‘lantirilgan, natija noma’lum" />
            {status.pending.length ? (
              <ul className="flex flex-col gap-2">
                {status.pending.map((b) => {
                  const cow = data.animals.find((x) => x.id === b.animalId)
                  const d = daysBetween(b.date, today)
                  return (
                    <li key={b.id} className="rounded-2xl border border-line bg-surface-2 p-2.5">
                      <AnimalMini animal={cow} sub={`${fmtDate(b.date)} · ${b.method === 'ai' ? `urug‘ ${b.semenCode ?? ''}` : b.bullName ?? 'buqa'}`} right={<Badge tone={d >= 35 ? 'warn' : 'info'}>{d}-kun</Badge>} />
                      <p className="mt-1.5 text-[12px] text-muted">
                        {d < 21 ? `21-kun (${fmtDateShort(addDays(b.date, 21))}) kuyikishni kuzating` : d < 35 ? `UTT tekshiruvi: ${fmtDateShort(addDays(b.date, 35))}` : 'UTT orqali bo‘g‘ozlikni tekshiring'}
                      </p>
                      {can('breedings') && (
                        <Button size="sm" variant="ghost" className="mt-1" icon={<Pencil size={13} />} onClick={() => setForm({ open: true, initial: b })}>
                          Natijani kiritish
                        </Button>
                      )}
                    </li>
                  )
                })}
              </ul>
            ) : (
              <Empty title="Tekshiruv kutilmayapti" />
            )}
          </Card>
          <Card>
            <SectionTitle title="Bo‘sh sigirlar" sub="Urug‘lantirish kerak" />
            {status.open.length ? (
              <ul className="flex flex-col gap-2">
                {status.open.map((o) => {
                  const cow = data.animals.find((x) => x.id === o.id)
                  const since = o.since ? daysBetween(o.since, today) : undefined
                  return (
                    <li key={o.id} className="rounded-2xl border border-line bg-surface-2 p-2.5">
                      <AnimalMini
                        animal={cow}
                        sub={o.since ? `tuqqaniga ${since} kun` : o.last?.result === 'open' ? `oxirgi urinish ${fmtDate(o.last.date)} — natija yo‘q` : 'urug‘lantirilmagan'}
                        right={since !== undefined && since > 90 ? <Badge tone="danger">Kechikmoqda</Badge> : since !== undefined && since < 45 ? <Badge tone="muted">Dam olish</Badge> : <Badge tone="warn">Tayyor</Badge>}
                      />
                    </li>
                  )
                })}
              </ul>
            ) : (
              <Empty title="Bo‘sh sigir yo‘q" />
            )}
          </Card>
        </div>
      ) : (
        <Card pad={false} className="overflow-x-auto">
          {history.length ? (
            <table className="tbl min-w-[900px]">
              <thead>
                <tr>
                  <th>Sigir</th>
                  <th>Sana</th>
                  <th>Usul</th>
                  <th>Urug‘ / buqa</th>
                  <th>Natija</th>
                  <th>Tug‘ish</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {history.map((b) => {
                  const cow = data.animals.find((x) => x.id === b.animalId)
                  return (
                    <tr key={b.id}>
                      <td className="min-w-[170px]">
                        <AnimalMini animal={cow} />
                      </td>
                      <td className="whitespace-nowrap">{fmtDate(b.date)}</td>
                      <td>
                        <Badge tone={b.method === 'ai' ? 'info' : 'ok'}>{b.method === 'ai' ? 'Sun’iy' : 'Buqa'}</Badge>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          {b.semenPhoto && <img src={b.semenPhoto} alt="" className="h-9 w-9 rounded-lg object-cover" />}
                          <div>
                            {b.method === 'ai' ? <span className="font-mono text-[12.5px] font-semibold">{b.semenCode ?? '—'}</span> : b.bullName ?? 'Tashqi buqa'}
                            <div className="text-[12px] text-muted">{b.semenBreed ?? b.technician ?? ''}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <Badge tone={b.calvingDate ? 'ok' : b.result === 'pregnant' ? 'info' : b.result === 'open' ? 'danger' : 'warn'}>{b.calvingDate ? 'Tug‘di' : b.result === 'pregnant' ? 'Bo‘g‘oz' : b.result === 'open' ? 'Bo‘sh' : 'Kutilmoqda'}</Badge>
                      </td>
                      <td className="whitespace-nowrap text-[12.5px]">{b.calvingDate ? fmtDate(b.calvingDate) : b.result === 'pregnant' ? <span className="text-muted">kutilmoqda {fmtDate(expectedCalving(b, s))}</span> : '—'}</td>
                      <td className="r">
                        {can('breedings') && (
                          <Button size="sm" variant="ghost" onClick={() => setForm({ open: true, initial: b })}>
                            <Pencil size={14} />
                          </Button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          ) : (
            <Empty title="Hali yozuv yo‘q" />
          )}
        </Card>
      )}

      <BreedingForm open={form.open} onClose={() => setForm({ open: false })} initial={form.initial} />
      {calving && <CalvingForm open onClose={() => setCalving(undefined)} breeding={calving} />}
    </div>
  )
}
