import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Save, ShoppingCart } from 'lucide-react'
import { useData } from '../context/app'
import type { MilkRec } from '../lib/types'
import { activeAnimals, cowMilkAvg, milkBetween, milkTotal, periodRange, settingsOf, type Period } from '../lib/calc'
import { addDays, fmtDate, fmtMoney, fmtNum, sum, todayISO, uid } from '../lib/format'
import { downloadCSV } from '../lib/csv'
import { Badge, Button, Card, Empty, ExportButton, Icon3D, Input, Modal, NumberInput, PageHeader, SectionTitle, Spinner, Stat, cx, toast } from '../components/ui'
import { AnimalMini } from '../components/animals'
import { PeriodBar } from '../components/period'
import { MiniBars } from '../components/charts'
import { TxForm } from '../components/forms'

export default function Dairy() {
  const { data, loading, can, saveMany, sees } = useData()
  const s = settingsOf(data)
  const [params, setParams] = useSearchParams()
  const [entry, setEntry] = useState(params.get('kiritish') === '1')
  const [sell, setSell] = useState(false)
  const [period, setPeriod] = useState<Period>('month')
  const [anchor, setAnchor] = useState(todayISO())
  const today = todayISO()

  const cows = useMemo(() => activeAnimals(data).filter((a) => a.type === 'cow' && a.lactating), [data])
  const range = periodRange(period === 'day' ? 'week' : period, anchor)
  const series = useMemo(() => range.buckets.map((b) => ({ label: b.label, l: b.from > today ? 0 : Math.round(milkBetween(data, b.from, b.to)) })), [data, range, today])
  const total = milkBetween(data, range.from, range.to)
  const todayL = milkBetween(data, today, today)
  const yesterdayL = milkBetween(data, addDays(today, -1), addDays(today, -1))
  const sold = sum(data.transactions.filter((t) => t.category === 'Sut sotish' && t.date >= range.from && t.date <= range.to).map((t) => t.liters ?? 0))
  const soldSum = sum(data.transactions.filter((t) => t.category === 'Sut sotish' && t.date >= range.from && t.date <= range.to).map((t) => t.amount))
  const withdrawal = new Set(data.health.filter((h) => h.withdrawalUntil && h.withdrawalUntil >= today).map((h) => h.animalId))

  const perCow = useMemo(
    () =>
      cows
        .map((c) => {
          const a7 = cowMilkAvg(data, c.id, 7)
          const prev = (() => {
            const recs = data.milk.filter((m) => m.animalId === c.id && m.date >= addDays(today, -13) && m.date <= addDays(today, -7))
            return recs.length ? sum(recs.map(milkTotal)) / recs.length : 0
          })()
          return { cow: c, a7, a30: cowMilkAvg(data, c.id, 30), trend: prev ? (a7 - prev) / prev : 0, total: sum(data.milk.filter((m) => m.animalId === c.id && m.date >= range.from && m.date <= range.to).map(milkTotal)) }
        })
        .sort((a, b) => b.a7 - a.a7),
    [cows, data, today, range],
  )

  useEffect(() => {
    if (params.get('kiritish') === '1') setEntry(true)
  }, [params])

  if (loading) return <Spinner />

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Sut va sog‘in"
        sub={`${cows.length} sigir sog‘inda`}
        icon={<Icon3D name="milk" size={42} />}
        actions={
          <>
            <ExportButton
              onClick={() =>
                downloadCSV<MilkRec>(
                  'sut-sogim',
                  data.milk.filter((m) => m.date >= range.from && m.date <= range.to).sort((a, b) => a.date.localeCompare(b.date)),
                  [
                    { key: 'd', label: 'Sana', value: (m) => m.date },
                    { key: 'a', label: 'Sigir', value: (m) => data.animals.find((a) => a.id === m.animalId)?.tagNo },
                    { key: 'n', label: 'Laqabi', value: (m) => data.animals.find((a) => a.id === m.animalId)?.name },
                    { key: 'm', label: 'Ertalab (l)', value: (m) => m.morning },
                    { key: 'e', label: 'Kechqurun (l)', value: (m) => m.evening },
                    { key: 't', label: 'Jami (l)', value: (m) => milkTotal(m) },
                  ],
                )
              }
            />
            {can('transactions') && (
              <Button variant="secondary" icon={<ShoppingCart size={15} />} onClick={() => setSell(true)}>
                Sut sotildi
              </Button>
            )}
            {can('milk') && <Button onClick={() => setEntry(true)}>Bugungi sutni kiritish</Button>}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Bugun" value={`${fmtNum(todayL)} l`} sub={`kecha ${fmtNum(yesterdayL)} l`} icon={<Icon3D name="milk" size={28} />} />
        <Stat label="Sigir boshiga (7 kun)" value={`${(cows.length ? sum(perCow.map((p) => p.a7)) / cows.length : 0).toFixed(1).replace('.', ',')} l`} sub="kunlik o‘rtacha" icon={<Icon3D name="cow" size={28} />} />
        <Stat label="Davr bo‘yicha jami" value={`${fmtNum(total)} l`} sub={sees('transactions') ? `≈ ${fmtMoney(total * s.milkPrice)}` : undefined} icon={<Icon3D name="droplet" size={28} />} />
        {sees('transactions') ? <Stat label="Sotilgan" value={`${fmtNum(sold)} l`} sub={fmtMoney(soldSum)} icon={<Icon3D name="money" size={28} />} /> : <Stat label="Sog‘in sigirlar" value={cows.length} />}
      </div>

      <Card>
        <SectionTitle title="Sut miqdori" icon={<Icon3D name="bar" size={26} />} action={<PeriodBar period={period} anchor={anchor} onPeriod={setPeriod} onAnchor={setAnchor} />} />
        <MiniBars data={series} dataKey="l" color="var(--chart-3)" unit="l" height={240} />
      </Card>

      <Card pad={false} className="overflow-x-auto">
        <div className="p-4 pb-0 sm:p-5 sm:pb-0">
          <SectionTitle title="Sigirlar bo‘yicha" sub="Kim qancha sut beryapti" />
        </div>
        {perCow.length ? (
          <table className="tbl sm:min-w-[640px]">
            <thead>
              <tr>
                <th>Sigir</th>
                <th className="r">7 kun o‘rt.</th>
                <th className="r hidden sm:table-cell">30 kun o‘rt.</th>
                <th className="r">O‘zgarish</th>
                <th className="r hidden sm:table-cell">Davr jami</th>
                <th className="hidden sm:table-cell">Holat</th>
              </tr>
            </thead>
            <tbody>
              {perCow.map((p) => (
                <tr key={p.cow.id}>
                  <td className="sm:min-w-[180px]">
                    <AnimalMini animal={p.cow} sub={p.cow.breed} />
                  </td>
                  <td className="r font-bold">{p.a7.toFixed(1).replace('.', ',')} l</td>
                  <td className="r hidden sm:table-cell">{p.a30.toFixed(1).replace('.', ',')} l</td>
                  <td className={cx('r font-semibold', p.trend < -0.08 ? 'text-danger' : p.trend > 0.03 ? 'text-ok' : 'text-muted')}>{p.trend ? `${p.trend > 0 ? '+' : ''}${(p.trend * 100).toFixed(0)}%` : '—'}</td>
                  <td className="r hidden sm:table-cell">{fmtNum(p.total)} l</td>
                  <td className="hidden sm:table-cell">
                    {withdrawal.has(p.cow.id) ? <Badge tone="danger">Antibiotik — sut sotilmaydi</Badge> : p.trend < -0.08 ? <Badge tone="warn">Sut kamaymoqda</Badge> : <Badge tone="ok">Me’yorda</Badge>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty title="Sog‘inda sigir yo‘q" text="Sigir kartochkasida “Sog‘inga qaytarish” tugmasi bor" />
        )}
      </Card>

      <MilkEntry
        open={entry}
        onClose={() => {
          setEntry(false)
          if (params.get('kiritish')) setParams({})
        }}
        cows={cows.map((c) => ({ id: c.id, label: c.name ?? c.tagNo, tag: c.tagNo, warn: withdrawal.has(c.id) }))}
        existing={data.milk}
        onSave={(recs) => saveMany('milk', recs)}
      />
      <TxForm open={sell} onClose={() => setSell(false)} kind="income" initial={{ id: uid(), date: today, kind: 'income', category: 'Sut sotish', amount: Math.round(todayL * s.milkPrice), liters: Math.round(todayL) }} />
    </div>
  )
}

function MilkEntry({ open, onClose, cows, existing, onSave }: { open: boolean; onClose: () => void; cows: { id: string; label: string; tag: string; warn: boolean }[]; existing: MilkRec[]; onSave: (r: MilkRec[]) => Promise<void> }) {
  const [date, setDate] = useState(todayISO())
  const [vals, setVals] = useState<Record<string, { m: number | ''; e: number | ''; id?: string }>>({})
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!open) return
    const v: typeof vals = {}
    for (const c of cows) {
      const r = existing.find((x) => x.animalId === c.id && x.date === date)
      v[c.id] = { m: r?.morning ?? '', e: r?.evening ?? '', id: r?.id }
    }
    setVals(v)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, date])
  const total = sum(Object.values(vals).map((v) => (Number(v.m) || 0) + (Number(v.e) || 0)))
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Sut kiritish"
      wide
      footer={
        <>
          <span className="mr-auto text-sm font-semibold text-muted">
            Jami: <b className="num text-ink">{fmtNum(total, 1)} l</b>
          </span>
          <Button variant="ghost" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button
            loading={busy}
            icon={<Save size={15} />}
            onClick={async () => {
              const recs: MilkRec[] = Object.entries(vals)
                .filter(([, v]) => v.m !== '' || v.e !== '')
                .map(([animalId, v]) => ({ id: v.id ?? uid(), animalId, date, morning: v.m === '' ? undefined : v.m, evening: v.e === '' ? undefined : v.e }))
              if (!recs.length) {
                toast('Hech narsa kiritilmadi', 'warn')
                return
              }
              setBusy(true)
              try {
                await onSave(recs)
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
      <div className="mb-3 flex items-center gap-3">
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="!w-auto" />
        <span className="text-[13px] text-muted">{fmtDate(date)}</span>
      </div>
      {cows.length === 0 ? (
        <Empty title="Sog‘inda sigir yo‘q" />
      ) : (
        <div className="flex flex-col divide-y divide-line">
          <div className="grid grid-cols-[1fr_92px_92px_64px] gap-2 pb-2 text-[12px] font-semibold text-muted">
            <span>Sigir</span>
            <span>Ertalab, l</span>
            <span>Kechqurun, l</span>
            <span className="text-right">Jami</span>
          </div>
          {cows.map((c) => {
            const v = vals[c.id] ?? { m: '', e: '' }
            return (
              <div key={c.id} className="grid grid-cols-[1fr_92px_92px_64px] items-center gap-2 py-2">
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-semibold text-ink">{c.label}</p>
                  <p className="font-mono text-[11px] text-faint">{c.tag}</p>
                  {c.warn && <p className="text-[11px] font-semibold text-danger">antibiotik cheklovi</p>}
                </div>
                <NumberInput value={v.m} onChange={(x) => setVals((s) => ({ ...s, [c.id]: { ...v, m: x } }))} placeholder="0" className="!px-2.5" />
                <NumberInput value={v.e} onChange={(x) => setVals((s) => ({ ...s, [c.id]: { ...v, e: x } }))} placeholder="0" className="!px-2.5" />
                <span className="num text-right text-[13.5px] font-bold text-ink">{fmtNum((Number(v.m) || 0) + (Number(v.e) || 0), 1)}</span>
              </div>
            )
          })}
        </div>
      )}
    </Modal>
  )
}
