import { useMemo, useState } from 'react'
import { Plus, Pencil, CheckCircle2 } from 'lucide-react'
import { useData } from '../context/app'
import type { HealthRec, HealthType } from '../lib/types'
import { activeAnimals, animalLabel } from '../lib/calc'
import { daysBetween, fmtDate, fmtMoney, sum, todayISO, addDays, uid } from '../lib/format'
import { downloadCSV } from '../lib/csv'
import { Badge, Button, Card, Empty, ExportButton, Icon3D, PageHeader, SearchBox, SectionTitle, Segmented, Select, Spinner, Stat } from '../components/ui'
import { AnimalMini, HEALTH_LABEL } from '../components/animals'
import { HEALTH_TYPE_LABEL, HealthForm } from '../components/forms'

export default function Vet() {
  const { data, loading, can, save, sees } = useData()
  const today = todayISO()
  const [form, setForm] = useState<{ open: boolean; initial?: HealthRec }>({ open: false })
  const [tab, setTab] = useState<'plan' | 'journal'>('plan')
  const [q, setQ] = useState('')
  const [type, setType] = useState<'' | HealthType>('')

  const sick = useMemo(() => activeAnimals(data).filter((a) => a.health !== 'healthy'), [data])
  const upcoming = useMemo(
    () =>
      data.health
        .filter((h) => h.nextDate && !h.resolved && h.nextDate <= addDays(today, 30) && data.animals.find((a) => a.id === h.animalId)?.status === 'active')
        .sort((a, b) => a.nextDate!.localeCompare(b.nextDate!)),
    [data, today],
  )
  const withdrawal = data.health.filter((h) => h.withdrawalUntil && h.withdrawalUntil >= today)
  const journal = useMemo(() => {
    const s = q.trim().toLowerCase()
    return [...data.health]
      .filter((h) => !type || h.type === type)
      .filter((h) => !s || [h.title, h.drug, h.vetName, data.animals.find((a) => a.id === h.animalId)?.tagNo, data.animals.find((a) => a.id === h.animalId)?.name].some((v) => v?.toLowerCase().includes(s)))
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [data, q, type])
  const costYear = sum(data.health.filter((h) => h.date >= addDays(today, -365)).map((h) => h.cost ?? 0))

  if (loading) return <Spinner />

  const grouped = upcoming.reduce<Record<string, HealthRec[]>>((acc, h) => {
    const k = `${h.title}|${h.nextDate}`
    ;(acc[k] ??= []).push(h)
    return acc
  }, {})

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Veterinariya"
        sub="Kasallik, davolash, emlash rejasi"
        icon={<Icon3D name="stethoscope" size={42} />}
        actions={
          <>
            <ExportButton
              onClick={() =>
                downloadCSV<HealthRec>('veterinariya', journal, [
                  { key: 'd', label: 'Sana', value: (h) => h.date },
                  { key: 'a', label: 'Hayvon', value: (h) => animalLabel(data.animals.find((a) => a.id === h.animalId)) },
                  { key: 't', label: 'Turi', value: (h) => HEALTH_TYPE_LABEL[h.type] },
                  { key: 'n', label: 'Tashxis / nomi', value: (h) => h.title },
                  { key: 'dr', label: 'Dori', value: (h) => h.drug },
                  { key: 'ds', label: 'Doza', value: (h) => h.dose },
                  { key: 'v', label: 'Veterinar', value: (h) => h.vetName },
                  { key: 'c', label: 'Narxi', value: (h) => h.cost },
                  { key: 'nx', label: 'Keyingi sana', value: (h) => h.nextDate },
                  { key: 'w', label: 'Cheklov tugashi', value: (h) => h.withdrawalUntil },
                  { key: 'no', label: 'Izoh', value: (h) => h.notes },
                ])
              }
            />
            {can('health') && (
              <Button icon={<Plus size={16} />} onClick={() => setForm({ open: true })}>
                Yozuv qo‘shish
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Kasal / davolanmoqda" value={sick.length} tone={sick.length ? 'danger' : 'ok'} icon={<Icon3D name="pill" size={28} />} />
        <Stat label="30 kunlik reja" value={upcoming.length} sub={upcoming[0] ? `eng yaqini ${fmtDate(upcoming[0].nextDate)}` : undefined} icon={<Icon3D name="syringe" size={28} />} />
        <Stat label="Sut/go‘sht cheklovi" value={new Set(withdrawal.map((w) => w.animalId)).size} sub="antibiotikdan keyin" icon={<Icon3D name="warning" size={28} />} />
        {sees('transactions') ? <Stat label="Yillik veterinar xarajati" value={fmtMoney(costYear)} icon={<Icon3D name="receipt" size={28} />} /> : <Stat label="Yozuvlar" value={data.health.length} />}
      </div>

      <Segmented value={tab} onChange={setTab} options={[{ value: 'plan', label: 'Holat va reja' }, { value: 'journal', label: 'Jurnal', count: data.health.length }]} />

      {tab === 'plan' ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card>
            <SectionTitle title="Kasal va kuzatuvdagilar" />
            {sick.length ? (
              <ul className="flex flex-col gap-2">
                {sick.map((a) => {
                  const last = data.health.filter((h) => h.animalId === a.id).sort((x, y) => y.date.localeCompare(x.date))[0]
                  return (
                    <li key={a.id} className="rounded-2xl border border-line bg-surface-2 p-2.5">
                      <AnimalMini animal={a} sub={last ? `${last.title} · ${fmtDate(last.date)}${last.drug ? ` · ${last.drug}` : ''}` : undefined} right={<Badge tone={HEALTH_LABEL[a.health].tone}>{HEALTH_LABEL[a.health].label}</Badge>} />
                      {can('animals') && (
                        <div className="mt-2 flex gap-2">
                          <Button size="sm" variant="soft" icon={<CheckCircle2 size={14} />} onClick={() => save('animals', { ...a, health: 'healthy' })}>
                            Sog‘aydi
                          </Button>
                          {can('health') && (
                            <Button size="sm" variant="ghost" onClick={() => setForm({ open: true, initial: { id: uid(), animalId: a.id, date: today, type: 'treatment', title: last?.title ?? '', drug: last?.drug, dose: last?.dose } })}>
                              Muolaja qo‘shish
                            </Button>
                          )}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            ) : (
              <Empty title="Hamma sog‘lom" icon={<Icon3D name="sparkles" size={36} />} />
            )}
          </Card>
          <Card>
            <SectionTitle title="Emlash va muolaja rejasi" sub="Keyingi 30 kun" />
            {Object.keys(grouped).length ? (
              <ul className="flex flex-col gap-2">
                {Object.entries(grouped).map(([k, hs]) => {
                  const h = hs[0]
                  const left = daysBetween(today, h.nextDate!)
                  return (
                    <li key={k} className="rounded-2xl border border-line bg-surface-2 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <b className="text-[13.5px] text-ink">{h.title}</b>
                        <Badge tone={left < 0 ? 'danger' : left <= 3 ? 'warn' : 'info'}>{left < 0 ? `${-left} kun kechikdi` : left === 0 ? 'bugun' : `${left} kundan keyin`}</Badge>
                      </div>
                      <p className="mt-0.5 text-[12.5px] text-muted">
                        {fmtDate(h.nextDate)} · {hs.length === 1 ? animalLabel(data.animals.find((a) => a.id === h.animalId)) : `${hs.length} bosh`}
                        {h.drug && ` · ${h.drug}`}
                      </p>
                      {can('health') && (
                        <Button
                          size="sm"
                          variant="soft"
                          className="mt-2"
                          onClick={async () => {
                            for (const x of hs) {
                              await save('health', { ...x, resolved: true }, { silent: true })
                              await save('health', { id: uid(), animalId: x.animalId, date: today, type: x.type, title: x.title, drug: x.drug, dose: x.dose, vetName: x.vetName, cost: x.cost }, { silent: true })
                            }
                          }}
                        >
                          Bajarildi ({hs.length})
                        </Button>
                      )}
                    </li>
                  )
                })}
              </ul>
            ) : (
              <Empty title="Reja bo‘sh" />
            )}
          </Card>
        </div>
      ) : (
        <Card pad={false} className="overflow-x-auto">
          <div className="flex flex-wrap gap-2 p-4 pb-2">
            <SearchBox value={q} onChange={setQ} placeholder="Hayvon, tashxis, dori…" className="min-w-[200px] flex-1" />
            <Select value={type} onChange={(e) => setType(e.target.value as HealthType | '')} className="!w-auto">
              <option value="">Barcha turlar</option>
              {Object.entries(HEALTH_TYPE_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </div>
          {journal.length ? (
            <table className="tbl min-w-[860px]">
              <thead>
                <tr>
                  <th>Sana</th>
                  <th>Hayvon</th>
                  <th>Turi</th>
                  <th>Tashxis / nomi</th>
                  <th>Dori, doza</th>
                  <th>Veterinar</th>
                  {sees('transactions') && <th className="r">Narxi</th>}
                  <th />
                </tr>
              </thead>
              <tbody>
                {journal.slice(0, 300).map((h) => (
                  <tr key={h.id}>
                    <td className="whitespace-nowrap">{fmtDate(h.date)}</td>
                    <td className="min-w-[160px]">
                      <AnimalMini animal={data.animals.find((a) => a.id === h.animalId)} />
                    </td>
                    <td>
                      <Badge tone={h.type === 'treatment' ? 'danger' : h.type === 'vaccine' ? 'info' : 'ok'}>{HEALTH_TYPE_LABEL[h.type]}</Badge>
                    </td>
                    <td className="font-semibold">{h.title}</td>
                    <td className="text-muted">{[h.drug, h.dose].filter(Boolean).join(' · ') || '—'}</td>
                    <td className="text-muted">{h.vetName ?? '—'}</td>
                    {sees('transactions') && <td className="r">{h.cost ? fmtMoney(h.cost) : '—'}</td>}
                    <td className="r">
                      {can('health') && (
                        <Button size="sm" variant="ghost" onClick={() => setForm({ open: true, initial: h })}>
                          <Pencil size={14} />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty title="Yozuv topilmadi" />
          )}
        </Card>
      )}

      <HealthForm open={form.open} onClose={() => setForm({ open: false })} initial={form.initial && data.health.some((h) => h.id === form.initial!.id) ? form.initial : undefined} animalId={form.initial?.animalId} />
    </div>
  )
}
