import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LayoutGrid, List, Plus } from 'lucide-react'
import { useData } from '../context/app'
import type { Animal, AnimalType } from '../lib/types'
import { adg, animalLabel, currentWeight, reproStatus, TYPE_LABEL, TYPE_LABEL_PLURAL } from '../lib/calc'
import { ageLabel, fmtDate, fmtNum } from '../lib/format'
import { downloadCSV } from '../lib/csv'
import { Badge, Button, Card, Empty, ExportButton, Icon3D, PageHeader, SearchBox, Segmented, Select, Spinner } from '../components/ui'
import { AnimalCard, AnimalMini, HEALTH_LABEL, STATUS_LABEL } from '../components/animals'
import { AnimalForm } from '../components/forms'

type Tab = 'all' | AnimalType | 'exited'

export default function Animals() {
  const { data, loading, can } = useData()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tur') as Tab) || 'all'
  const [q, setQ] = useState('')
  const [health, setHealth] = useState('')
  const [group, setGroup] = useState('')
  const [view, setView] = useState<'grid' | 'list'>(() => (localStorage.getItem('chorva-animals-view') as 'grid' | 'list') || 'grid')
  const [adding, setAdding] = useState(false)

  const groups = useMemo(() => [...new Set(data.animals.map((a) => a.group).filter(Boolean))] as string[], [data.animals])
  const counts = useMemo(() => {
    const act = data.animals.filter((a) => a.status === 'active')
    return { all: act.length, cow: act.filter((a) => a.type === 'cow').length, heifer: act.filter((a) => a.type === 'heifer').length, bull: act.filter((a) => a.type === 'bull').length, calf: act.filter((a) => a.type === 'calf').length, exited: data.animals.length - act.length }
  }, [data.animals])

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return data.animals
      .filter((a) => (tab === 'exited' ? a.status !== 'active' : a.status === 'active' && (tab === 'all' || a.type === tab)))
      .filter((a) => !health || a.health === health)
      .filter((a) => !group || a.group === group)
      .filter((a) => !s || [a.tagNo, a.name, a.breed, a.group, a.color].some((v) => v?.toLowerCase().includes(s)))
      .sort((a, b) => a.tagNo.localeCompare(b.tagNo))
  }, [data.animals, tab, q, health, group])

  if (loading) return <Spinner />

  const exportCSV = () =>
    downloadCSV<Animal>('hayvonlar', list, [
      { key: 'tag', label: 'Ear-tag', value: (a) => a.tagNo },
      { key: 'name', label: 'Laqabi', value: (a) => a.name },
      { key: 'type', label: 'Turi', value: (a) => TYPE_LABEL[a.type] },
      { key: 'breed', label: 'Zoti', value: (a) => a.breed },
      { key: 'sex', label: 'Jinsi', value: (a) => (a.sex === 'F' ? 'Urg‘ochi' : 'Erkak') },
      { key: 'birth', label: 'Tug‘ilgan', value: (a) => a.birthDate },
      { key: 'group', label: 'Guruh', value: (a) => a.group },
      { key: 'w', label: 'Vazni (kg)', value: (a) => currentWeight(data, a) },
      { key: 'adg', label: 'Kunlik o‘sish (kg)', value: (a) => adg(data, a)?.toFixed(2) },
      { key: 'health', label: 'Sog‘lig‘i', value: (a) => HEALTH_LABEL[a.health].label },
      { key: 'repro', label: 'Reproduktiv holat', value: (a) => reproStatus(data, a).label },
      { key: 'origin', label: 'Kelib chiqishi', value: (a) => (a.origin === 'bought' ? 'Sotib olingan' : 'Fermada tug‘ilgan') },
      { key: 'pd', label: 'Olingan sana', value: (a) => a.purchaseDate },
      { key: 'pp', label: 'Olingan narx', value: (a) => a.purchasePrice },
      { key: 'status', label: 'Holati', value: (a) => STATUS_LABEL[a.status] },
      { key: 'exit', label: 'Chiqim sanasi', value: (a) => a.exitDate },
      { key: 'sale', label: 'Sotilgan narx', value: (a) => a.salePrice },
    ])

  return (
    <div>
      <PageHeader
        title="Hayvonlar"
        sub={`${counts.all} bosh fermada`}
        icon={<Icon3D name="cow" size={40} />}
        actions={
          <>
            <ExportButton onClick={exportCSV} />
            {can('animals') && (
              <Button icon={<Plus size={16} />} onClick={() => setAdding(true)}>
                Hayvon qo‘shish
              </Button>
            )}
          </>
        }
      />

      <div className="mb-4 flex flex-col gap-3">
        <Segmented
          value={tab}
          onChange={(v) => setParams(v === 'all' ? {} : { tur: v })}
          options={[
            { value: 'all', label: 'Hammasi', count: counts.all },
            { value: 'cow', label: TYPE_LABEL_PLURAL.cow, count: counts.cow },
            { value: 'heifer', label: TYPE_LABEL_PLURAL.heifer, count: counts.heifer },
            { value: 'bull', label: TYPE_LABEL_PLURAL.bull, count: counts.bull },
            { value: 'calf', label: TYPE_LABEL_PLURAL.calf, count: counts.calf },
            { value: 'exited', label: 'Chiqib ketgan', count: counts.exited },
          ]}
        />
        <div className="flex flex-wrap gap-2">
          <SearchBox value={q} onChange={setQ} placeholder="Ear-tag, laqab, zot…" className="min-w-[200px] flex-1" />
          <Select value={health} onChange={(e) => setHealth(e.target.value)} className="!w-auto">
            <option value="">Barcha holat</option>
            {Object.entries(HEALTH_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Select>
          {groups.length > 0 && (
            <Select value={group} onChange={(e) => setGroup(e.target.value)} className="!w-auto">
              <option value="">Barcha guruh</option>
              {groups.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </Select>
          )}
          <Segmented
            value={view}
            onChange={(v) => {
              setView(v)
              localStorage.setItem('chorva-animals-view', v)
            }}
            options={[
              { value: 'grid', label: <LayoutGrid size={16} /> },
              { value: 'list', label: <List size={16} /> },
            ]}
          />
        </div>
      </div>

      {list.length === 0 ? (
        <Card>
          <Empty title="Hayvon topilmadi" text={data.animals.length ? 'Filtrlarni o‘zgartiring' : 'Birinchi hayvoningizni qo‘shing'} action={can('animals') && <Button onClick={() => setAdding(true)} icon={<Plus size={16} />}>Hayvon qo‘shish</Button>} />
        </Card>
      ) : view === 'grid' ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {list.map((a) => (
            <AnimalCard key={a.id} animal={a} data={data} />
          ))}
        </div>
      ) : (
        <Card pad={false} className="overflow-x-auto">
          <table className="tbl min-w-[760px]">
            <thead>
              <tr>
                <th>Hayvon</th>
                <th>Turi / zoti</th>
                <th>Yoshi</th>
                <th className="r">Vazn</th>
                <th className="r">Kunlik o‘sish</th>
                <th>Holat</th>
                <th>Guruh</th>
              </tr>
            </thead>
            <tbody>
              {list.map((a) => {
                const g = adg(data, a)
                const rs = reproStatus(data, a)
                return (
                  <tr key={a.id}>
                    <td className="min-w-[200px]">
                      <AnimalMini animal={a} sub={a.status !== 'active' ? `${STATUS_LABEL[a.status]} · ${fmtDate(a.exitDate)}` : animalLabel(a)} />
                    </td>
                    <td>
                      {TYPE_LABEL[a.type]}
                      <div className="text-[12px] text-muted">{a.breed}</div>
                    </td>
                    <td className="whitespace-nowrap">{ageLabel(a.birthDate)}</td>
                    <td className="r font-semibold">{fmtNum(currentWeight(data, a))} kg</td>
                    <td className="r">{g !== undefined ? `${g.toFixed(2).replace('.', ',')} kg` : '—'}</td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        <Badge tone={HEALTH_LABEL[a.health].tone}>{HEALTH_LABEL[a.health].label}</Badge>
                        {rs.label !== '—' && <Badge tone={rs.tone}>{rs.label}</Badge>}
                      </div>
                    </td>
                    <td className="text-muted">{a.group ?? '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Card>
      )}

      <AnimalForm open={adding} onClose={() => setAdding(false)} presetType={tab === 'all' || tab === 'exited' ? undefined : tab} />
    </div>
  )
}
