import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { useData } from '../context/app'
import type { Animal } from '../lib/types'
import { adg, activeAnimals, animalLabel, currentWeight, settingsOf } from '../lib/calc'
import { addDays, ageLabel, daysBetween, fmtDate, fmtNum, todayISO } from '../lib/format'
import { downloadCSV } from '../lib/csv'
import { Badge, Button, Card, Empty, ExportButton, Icon3D, PageHeader, Spinner, Stat, cx } from '../components/ui'
import { AnimalMini } from '../components/animals'
import { AnimalForm } from '../components/forms'

export default function Calves() {
  const { data, loading, can, save } = useData()
  const s = settingsOf(data)
  const today = todayISO()
  const [adding, setAdding] = useState(false)
  const calves = useMemo(() => activeAnimals(data).filter((a) => a.type === 'calf').sort((a, b) => (b.birthDate ?? '').localeCompare(a.birthDate ?? '')), [data])
  const bornYear = data.animals.filter((a) => a.origin === 'born' && a.birthDate && a.birthDate >= addDays(today, -365))
  const deadYoung = bornYear.filter((a) => a.status === 'dead').length

  if (loading) return <Spinner />

  const row = (c: Animal) => {
    const age = c.birthDate ? daysBetween(c.birthDate, today) : 0
    const mother = data.animals.find((m) => m.id === c.motherId)
    const g = adg(data, c)
    const milkDays = c.birthDate ? daysBetween(c.birthDate, c.milkFeedingEnd ?? today) : 0
    return { c, age, mother, g, w: currentWeight(data, c), milkDays }
  }
  const rows = calves.map(row)

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Buzoqlar"
        sub="Tug‘ilgandan sutdan ajratilgunicha va yemga o‘tgunicha"
        icon={<Icon3D name="calf" size={42} />}
        actions={
          <>
            <ExportButton
              onClick={() =>
                downloadCSV('buzoqlar', rows, [
                  { key: 't', label: 'Ear-tag', value: (r) => r.c.tagNo },
                  { key: 's', label: 'Jinsi', value: (r) => (r.c.sex === 'F' ? 'Urg‘ochi' : 'Erkak') },
                  { key: 'b', label: 'Tug‘ilgan', value: (r) => r.c.birthDate },
                  { key: 'm', label: 'Onasi', value: (r) => (r.mother ? animalLabel(r.mother) : '') },
                  { key: 'f', label: 'Otasi / urug‘', value: (r) => r.c.fatherInfo },
                  { key: 'bw', label: 'Tug‘ilgandagi vazn', value: (r) => r.c.birthWeight },
                  { key: 'w', label: 'Hozirgi vazn', value: (r) => r.w },
                  { key: 'g', label: 'Kunlik o‘sish', value: (r) => r.g?.toFixed(2) },
                  { key: 'me', label: 'Sut emish tugagan', value: (r) => r.c.milkFeedingEnd },
                  { key: 'md', label: 'Sut emgan kunlar', value: (r) => r.milkDays },
                  { key: 'fs', label: 'Yemga qo‘shilgan', value: (r) => r.c.feedStartDate },
                ])
              }
            />
            {can('animals') && (
              <Button icon={<Plus size={16} />} onClick={() => setAdding(true)}>
                Buzoq qo‘shish
              </Button>
            )}
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Buzoqlar" value={`${calves.length} bosh`} sub={`${calves.filter((c) => c.sex === 'F').length} urg‘ochi · ${calves.filter((c) => c.sex === 'M').length} erkak`} icon={<Icon3D name="calf" size={28} />} />
        <Stat label="Sut emyapti" value={calves.filter((c) => !c.milkFeedingEnd).length} sub={`ajratish ${s.weaningDays} kunda`} icon={<Icon3D name="bottle" size={28} />} />
        <Stat label="Yemga o‘tgan" value={calves.filter((c) => c.feedStartDate && c.feedStartDate <= today).length} icon={<Icon3D name="hay" size={28} />} />
        <Stat label="So‘nggi 12 oyda tug‘ilgan" value={bornYear.length} sub={deadYoung ? `${deadYoung} nobud` : 'yo‘qotishsiz'} tone={deadYoung ? 'danger' : undefined} icon={<Icon3D name="seedling" size={28} />} />
      </div>
      {rows.length === 0 ? (
        <Card>
          <Empty title="Buzoq yo‘q" text="Sigir tuqqanda Urug‘lantirish bo‘limidan “Tug‘di” tugmasini bosing — buzoq avtomatik qo‘shiladi." />
        </Card>
      ) : (
        <Card pad={false} className="overflow-x-auto">
          <table className="tbl min-w-[920px]">
            <thead>
              <tr>
                <th>Buzoq</th>
                <th>Onasi</th>
                <th className="r">Tug‘ilganda</th>
                <th className="r">Hozir</th>
                <th className="r">Kunlik o‘sish</th>
                <th>Sut emish</th>
                <th>Yem</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ c, age, mother, g, w, milkDays }) => (
                <tr key={c.id}>
                  <td className="min-w-[180px]">
                    <AnimalMini animal={c} sub={`${c.sex === 'F' ? 'urg‘ochi' : 'erkak'} · ${ageLabel(c.birthDate)} · ${fmtDate(c.birthDate)}`} />
                  </td>
                  <td className="min-w-[160px]">{mother ? <AnimalMini animal={mother} sub={c.fatherInfo ? `ota: ${c.fatherInfo}` : undefined} /> : <span className="text-muted">{c.fatherInfo ?? '—'}</span>}</td>
                  <td className="r">{c.birthWeight ? `${c.birthWeight} kg` : '—'}</td>
                  <td className="r font-semibold">{fmtNum(w)} kg</td>
                  <td className={cx('r font-semibold', g !== undefined && g < 0.6 ? 'text-danger' : 'text-ink')}>{g !== undefined ? `${g.toFixed(2).replace('.', ',')} kg` : '—'}</td>
                  <td className="whitespace-nowrap">
                    {c.milkFeedingEnd ? (
                      <span className="text-[12.5px]">
                        {milkDays} kun <span className="text-muted">({fmtDate(c.milkFeedingEnd)} gacha)</span>
                      </span>
                    ) : (
                      <Badge tone={age >= s.weaningDays - 5 ? 'warn' : 'info'}>{age} kun — davom etmoqda</Badge>
                    )}
                  </td>
                  <td className="whitespace-nowrap text-[12.5px]">{c.feedStartDate ? fmtDate(c.feedStartDate) : <span className="text-faint">hali yo‘q</span>}</td>
                  <td className="r">
                    {can('animals') && (
                      <div className="flex justify-end gap-1">
                        {!c.milkFeedingEnd && (
                          <Button size="sm" variant="soft" onClick={() => save('animals', { ...c, milkFeedingEnd: today, feedStartDate: c.feedStartDate ?? today })}>
                            Sutdan ajratish
                          </Button>
                        )}
                        {c.milkFeedingEnd && !c.feedStartDate && (
                          <Button size="sm" variant="soft" onClick={() => save('animals', { ...c, feedStartDate: today })}>
                            Yemga qo‘shish
                          </Button>
                        )}
                        {age > 150 && (
                          <Button size="sm" variant="ghost" onClick={() => save('animals', { ...c, type: c.sex === 'F' ? 'heifer' : 'bull', group: c.sex === 'F' ? 'G‘unajinlar' : 'Bo‘rdoqi', fatteningStart: c.sex === 'M' ? today : undefined })}>
                            {c.sex === 'F' ? 'G‘unajinga' : 'Bo‘rdoqiga'}
                          </Button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      <AnimalForm open={adding} onClose={() => setAdding(false)} presetType="calf" />
    </div>
  )
}
