import { useMemo, useState } from 'react'
import { Plus, Trash2, Save } from 'lucide-react'
import { useData } from '../context/app'
import type { AnimalType, Ration, RationItem } from '../lib/types'
import { activeAnimals, animalLabel, dailyRationCost, feedPrice, feedStocks, rationFor, TYPE_LABEL_PLURAL } from '../lib/calc'
import { fmtDate, fmtKg, fmtMoney, fmtNum, sum, todayISO, uid } from '../lib/format'
import { Button, Card, ConfirmButton, Empty, Field, Icon3D, Input, Modal, NumberInput, PageHeader, SectionTitle, Select, Spinner, toast } from '../components/ui'
import { AnimalSelect } from '../components/animals'

const SCOPES: AnimalType[] = ['cow', 'heifer', 'bull', 'calf']

export default function Rations() {
  const { data, loading, can, save, remove, sees } = useData()
  const money = sees('transactions')
  const today = todayISO()
  const [edit, setEdit] = useState<{ scope: AnimalType | 'animal'; ration?: Ration } | null>(null)

  const current = (scope: AnimalType) => data.rations.filter((r) => r.scope === scope && r.startDate <= today).sort((a, b) => b.startDate.localeCompare(a.startDate))[0]
  const custom = data.rations.filter((r) => r.scope === 'animal')
  const stocks = useMemo(() => feedStocks(data), [data])

  if (loading) return <Spinner />

  const heads = (scope: AnimalType) => activeAnimals(data).filter((a) => a.type === scope && rationFor(data, a, today)?.scope === scope).length

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Ratsion" sub="Har bir guruh kuniga nima va qancha yeydi" icon={<Icon3D name="hay" size={42} />} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {SCOPES.map((scope) => {
          const r = current(scope)
          const n = heads(scope)
          const cost = dailyRationCost(data, r)
          return (
            <Card key={scope}>
              <SectionTitle
                title={r?.name ?? TYPE_LABEL_PLURAL[scope]}
                sub={`${TYPE_LABEL_PLURAL[scope]} · ${n} bosh${r ? ` · ${fmtDate(r.startDate)} dan` : ''}`}
                icon={<Icon3D name={scope === 'bull' ? 'ox' : scope === 'calf' ? 'calf' : 'cow'} size={30} />}
                action={can('rations') && <Button size="sm" variant="soft" onClick={() => setEdit({ scope, ration: r })}>{r ? 'O‘zgartirish' : 'Tuzish'}</Button>}
              />
              {r ? (
                <>
                  <div className="-mx-1 overflow-x-auto px-1">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>Ozuqa</th>
                        <th className="r">1 boshga</th>
                        <th className="r">Guruhga/kun</th>
                        {money && <th className="r">so‘m/kun</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {r.items.map((it) => (
                        <tr key={it.feedId}>
                          <td className="font-semibold">{data.feeds.find((f) => f.id === it.feedId)?.name ?? '—'}</td>
                          <td className="r">{fmtNum(it.kg, 2)} kg</td>
                          <td className="r">{fmtKg(it.kg * n)}</td>
                          {money && <td className="r">{fmtNum(it.kg * feedPrice(data, it.feedId))}</td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 rounded-2xl bg-surface-2 px-3.5 py-2.5 text-[13px]">
                    <span className="text-muted">
                      1 boshga: <b className="text-ink">{fmtNum(sum(r.items.map((i) => i.kg)), 1)} kg/kun</b>
                    </span>
                    {money && (
                      <>
                        <span className="text-muted">
                          1 bosh: <b className="text-ink">{fmtMoney(cost)}/kun</b>
                        </span>
                        <span className="text-muted">
                          Guruh oyiga: <b className="text-ink">{fmtMoney(cost * n * 30)}</b>
                        </span>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <Empty title="Ratsion tuzilmagan" text="Ratsion bo‘lmasa ombor sarfi hisoblanmaydi" />
              )}
            </Card>
          )
        })}
      </div>

      <Card>
        <SectionTitle
          title="Alohida ratsionlar"
          sub="Kasal, juda semiz yoki maxsus boqiladigan hayvonlar uchun"
          action={can('rations') && <Button size="sm" icon={<Plus size={14} />} onClick={() => setEdit({ scope: 'animal' })}>Qo‘shish</Button>}
        />
        {custom.length ? (
          <ul className="flex flex-col gap-2">
            {custom.map((r) => {
              const a = data.animals.find((x) => x.id === r.animalId)
              return (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-surface-2 px-3.5 py-2.5">
                  <div>
                    <p className="text-[13.5px] font-semibold text-ink">
                      {animalLabel(a)} — {r.name}
                    </p>
                    <p className="text-[12px] text-muted">
                      {r.items.map((i) => `${data.feeds.find((f) => f.id === i.feedId)?.name} ${i.kg} kg`).join(' · ')}
                    </p>
                  </div>
                  {can('rations') && (
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setEdit({ scope: 'animal', ration: r })}>
                        O‘zgartirish
                      </Button>
                      <ConfirmButton onConfirm={() => remove('rations', r.id)} confirmText="O‘chirish?">
                        <Trash2 size={14} />
                      </ConfirmButton>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="text-[13px] text-muted">Yo‘q. Hamma hayvon o‘z guruhi ratsionida.</p>
        )}
      </Card>

      {stocks.length === 0 && (
        <Card>
          <Empty title="Avval omborga yem turlarini qo‘shing" />
        </Card>
      )}

      {edit && (
        <RationEditor
          scope={edit.scope}
          initial={edit.ration}
          onClose={() => setEdit(null)}
          onSave={async (r) => {
            const isSameDay = edit.ration && edit.ration.startDate === r.startDate
            await save('rations', isSameDay || edit.scope === 'animal' ? r : { ...r, id: uid() })
          }}
          feeds={data.feeds.map((f) => ({ id: f.id, name: f.name, price: feedPrice(data, f.id) }))}
          animals={activeAnimals(data)}
          money={money}
        />
      )}
    </div>
  )
}

function RationEditor({
  scope,
  initial,
  onClose,
  onSave,
  feeds,
  animals,
  money,
}: {
  scope: AnimalType | 'animal'
  initial?: Ration
  onClose: () => void
  onSave: (r: Ration) => Promise<void>
  feeds: { id: string; name: string; price: number }[]
  animals: import('../lib/types').Animal[]
  money: boolean
}) {
  const [name, setName] = useState(initial?.name ?? (scope === 'animal' ? 'Maxsus ratsion' : TYPE_LABEL_PLURAL[scope]))
  const [animalId, setAnimalId] = useState(initial?.animalId ?? '')
  const [items, setItems] = useState<RationItem[]>(initial?.items ?? [{ feedId: feeds[0]?.id ?? '', kg: 0 }])
  const [start, setStart] = useState(todayISO())
  const [busy, setBusy] = useState(false)
  const cost = sum(items.map((i) => i.kg * (feeds.find((f) => f.id === i.feedId)?.price ?? 0)))
  return (
    <Modal
      open
      onClose={onClose}
      title={scope === 'animal' ? 'Alohida ratsion' : `${TYPE_LABEL_PLURAL[scope]} ratsioni`}
      wide
      footer={
        <>
          <span className="mr-auto text-[13px] text-muted">
            1 boshga: <b className="text-ink">{fmtNum(sum(items.map((i) => i.kg)), 1)} kg</b>
            {money && (
              <>
                {' '}
                · <b className="text-ink">{fmtMoney(cost)}</b>/kun
              </>
            )}
          </span>
          <Button variant="ghost" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button
            loading={busy}
            icon={<Save size={15} />}
            onClick={async () => {
              const clean = items.filter((i) => i.feedId && i.kg > 0)
              if (!clean.length) return toast('Kamida bitta ozuqa kiriting', 'danger')
              if (scope === 'animal' && !animalId) return toast('Hayvonni tanlang', 'danger')
              setBusy(true)
              try {
                await onSave({ id: initial?.id ?? uid(), name, scope, animalId: scope === 'animal' ? animalId : undefined, items: clean, startDate: scope === 'animal' ? initial?.startDate ?? start : start })
                onClose()
              } finally {
                setBusy(false)
              }
            }}
          >
            Saqlash
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <Field label="Nomi">
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        {scope === 'animal' ? (
          <Field label="Hayvon" required>
            <AnimalSelect animals={animals} value={animalId} onChange={setAnimalId} />
          </Field>
        ) : (
          <Field label="Qaysi kundan" hint="O‘tgan kunlar hisobi eski ratsion bo‘yicha qoladi">
            <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
        )}
      </div>
      <div className="mt-4 flex flex-col gap-2">
        <div className="grid grid-cols-[1fr_110px_40px] gap-2 text-[12px] font-semibold text-muted">
          <span>Ozuqa</span>
          <span>kg / bosh / kun</span>
          <span />
        </div>
        {items.map((it, i) => (
          <div key={i} className="grid grid-cols-[1fr_110px_40px] items-center gap-2">
            <Select value={it.feedId} onChange={(e) => setItems((x) => x.map((y, j) => (j === i ? { ...y, feedId: e.target.value } : y)))}>
              <option value="">Tanlang</option>
              {feeds.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                  {money && f.price ? ` — ${fmtNum(f.price)} so‘m/kg` : ''}
                </option>
              ))}
            </Select>
            <NumberInput value={it.kg || ''} onChange={(v) => setItems((x) => x.map((y, j) => (j === i ? { ...y, kg: v === '' ? 0 : v } : y)))} />
            <button className="grid h-10 w-10 place-items-center rounded-xl text-danger hover:bg-danger-soft" onClick={() => setItems((x) => x.filter((_, j) => j !== i))} aria-label="O‘chirish">
              <Trash2 size={16} />
            </button>
          </div>
        ))}
        <Button variant="ghost" size="sm" className="w-fit" icon={<Plus size={14} />} onClick={() => setItems((x) => [...x, { feedId: '', kg: 0 }])}>
          Ozuqa qo‘shish
        </Button>
      </div>
    </Modal>
  )
}
