import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { useData } from '../context/app'
import { bullForecast, isFattening, settingsOf, type BullForecast } from '../lib/calc'
import { fmtDate, fmtDateShort, fmtMoney, fmtMoneyShort, fmtNum, sum } from '../lib/format'
import { downloadCSV } from '../lib/csv'
import { Badge, Button, Card, Empty, ExportButton, Icon3D, MiniStat, PageHeader, SectionTitle, Segmented, Spinner, Stat, cx } from '../components/ui'
import { AnimalMini } from '../components/animals'
import { AnimalForm, WeightForm } from '../components/forms'
import { MultiLine } from '../components/charts'

export default function Fattening() {
  const { data, loading, can, sees } = useData()
  const s = settingsOf(data)
  const [tab, setTab] = useState<'active' | 'sold'>('active')
  const [adding, setAdding] = useState(false)
  const [weigh, setWeigh] = useState(false)
  const money = sees('transactions')

  const active = useMemo(() => data.animals.filter((a) => a.status === 'active' && isFattening(a)).map((a) => bullForecast(data, a)), [data])
  const sold = useMemo(() => data.animals.filter((a) => a.type === 'bull' && a.status !== 'active' && a.salePrice).map((a) => bullForecast(data, a)), [data])

  const chart = useMemo(() => {
    const ids = active.slice(0, 6).map((f) => f.animal.id)
    const dates = [...new Set(data.weights.filter((w) => ids.includes(w.animalId)).map((w) => w.date))].sort()
    return {
      lines: active.slice(0, 6).map((f) => ({ key: f.animal.id, name: f.animal.name ?? f.animal.tagNo })),
      rows: dates.map((d) => {
        const row: Record<string, unknown> = { label: fmtDateShort(d) }
        for (const id of ids) {
          const w = data.weights.find((x) => x.animalId === id && x.date === d)
          if (w) row[id] = w.kg
        }
        return row
      }),
    }
  }, [active, data.weights])

  if (loading) return <Spinner />

  const list = tab === 'active' ? active : sold
  const avgAdg = (() => {
    const xs = active.map((f) => f.adg).filter((x): x is number => x !== undefined)
    return xs.length ? sum(xs) / xs.length : 0
  })()
  const soldProfit = sum(sold.map((f) => f.profitNow ?? 0))

  const exportCSV = () =>
    downloadCSV<BullForecast>(tab === 'active' ? 'bordoqi-buqalar' : 'sotilgan-buqalar', list, [
      { key: 't', label: 'Ear-tag', value: (f) => f.animal.tagNo },
      { key: 'n', label: 'Laqabi', value: (f) => f.animal.name },
      { key: 'b', label: 'Zoti', value: (f) => f.animal.breed },
      { key: 'd', label: 'Bo‘rdoqiga kirgan', value: (f) => f.animal.fatteningStart ?? f.animal.purchaseDate },
      { key: 'ew', label: 'Kirgandagi vazn', value: (f) => f.entryWeight },
      { key: 'pp', label: 'Olingan narx', value: (f) => f.animal.purchasePrice },
      { key: 'w', label: 'Hozirgi/sotuv vazni', value: (f) => f.weight },
      { key: 'days', label: 'Kun', value: (f) => f.days },
      { key: 'adg', label: 'Kunlik o‘sish', value: (f) => f.adg?.toFixed(2) },
      { key: 'fc', label: 'Yem xarajati', value: (f) => Math.round(f.feedCost) },
      { key: 'vc', label: 'Veterinar', value: (f) => f.vetCost },
      { key: 'tc', label: 'Jami xarajat', value: (f) => Math.round(f.totalCost) },
      { key: 'v', label: 'Qiymat / sotuv narxi', value: (f) => (f.valueNow ? Math.round(f.valueNow) : '') },
      { key: 'p', label: 'Foyda', value: (f) => (f.profitNow !== undefined ? Math.round(f.profitNow) : '') },
      { key: 'td', label: 'Maqsad vaznga yetish', value: (f) => f.targetDate },
    ])

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Bo‘rdoqi buqalar"
        sub="Yemga kirgandan sotilgunicha: vazn, xarajat, foyda"
        icon={<Icon3D name="ox" size={42} />}
        actions={
          <>
            <ExportButton onClick={exportCSV} />
            {can('weights') && (
              <Button variant="secondary" onClick={() => setWeigh(true)}>
                Vazn kiritish
              </Button>
            )}
            {can('animals') && (
              <Button icon={<Plus size={16} />} onClick={() => setAdding(true)}>
                Buqa olib kelindi
              </Button>
            )}
          </>
        }
      />

      <div className={cx('grid gap-3', money ? 'grid-cols-2 lg:grid-cols-5' : 'grid-cols-2 lg:grid-cols-3')}>
        <Stat label="Bo‘rdoqida" value={`${active.length} bosh`} sub={`jami ${fmtNum(sum(active.map((f) => f.weight ?? 0)))} kg`} icon={<Icon3D name="ox" size={28} />} />
        <Stat label="O‘rtacha kunlik o‘sish" value={`${avgAdg.toFixed(2).replace('.', ',')} kg`} tone={avgAdg < 0.8 ? 'danger' : 'ok'} sub="me’yor: 0,9–1,3 kg" icon={<Icon3D name="chartUp" size={28} />} />
        <Stat label="Sotuvga tayyor (30 kun)" value={`${active.filter((f) => f.daysToTarget !== undefined && f.daysToTarget <= 30).length} bosh`} sub={`maqsad ${s.targetSaleWeight} kg`} icon={<Icon3D name="calendar" size={28} />} />
        {money && <Stat label="Podaning hozirgi qiymati" value={fmtMoneyShort(sum(active.map((f) => f.valueNow ?? 0)))} sub={`xarajat ${fmtMoneyShort(sum(active.map((f) => f.totalCost)))}`} icon={<Icon3D name="money" size={28} />} />}
        {money && <Stat label="Sotilganlardan foyda" value={fmtMoneyShort(soldProfit)} tone={soldProfit < 0 ? 'danger' : 'ok'} sub={`${sold.length} bosh sotilgan`} icon={<Icon3D name="coin" size={28} />} />}
      </div>

      {active.length > 0 && chart.rows.length > 1 && (
        <Card>
          <SectionTitle title="Vazn o‘sishi" sub="Har bir buqa bo‘yicha" icon={<Icon3D name="scale" size={26} />} />
          <MultiLine data={chart.rows} lines={chart.lines} unit="kg" height={260} />
        </Card>
      )}

      <Segmented value={tab} onChange={setTab} options={[{ value: 'active', label: 'Bo‘rdoqida', count: active.length }, { value: 'sold', label: 'Sotilgan', count: sold.length }]} />

      {list.length === 0 ? (
        <Card>
          <Empty title={tab === 'active' ? 'Bo‘rdoqida buqa yo‘q' : 'Hali sotilmagan'} action={tab === 'active' && can('animals') && <Button onClick={() => setAdding(true)}>Buqa qo‘shish</Button>} />
        </Card>
      ) : (
        <>
        <div className="flex flex-col gap-3 md:hidden">
          {list.map((f) => (
            <Card key={f.animal.id} className="flex flex-col gap-3">
              <AnimalMini animal={f.animal} sub={`${f.animal.breed}${f.animal.seller ? ` · ${f.animal.seller}` : ''}`} />
              <div className="grid grid-cols-2 gap-2">
                <MiniStat label={`Kirgan · ${f.days} kun`} value={`${fmtNum(f.entryWeight)} kg`} />
                <MiniStat label={tab === 'active' ? 'Hozir' : 'Sotuvda'} value={`${fmtNum(f.weight)} kg${f.weight && f.entryWeight ? ` (+${fmtNum(f.weight - f.entryWeight)})` : ''}`} />
                <MiniStat label="Kunlik o‘sish" value={f.adg !== undefined ? `${f.adg.toFixed(2).replace('.', ',')} kg` : '—'} tone={f.adg !== undefined && f.adg < 0.7 ? 'danger' : undefined} />
                {money ? <MiniStat label="Yem xarajati" value={f.feedCost !== undefined ? fmtMoneyShort(f.feedCost) : '—'} /> : <MiniStat label="Kirgan sana" value={fmtDateShort(f.animal.fatteningStart ?? f.animal.purchaseDate)} />}
                {money && <MiniStat label="Olingan narx" value={f.animal.purchasePrice !== undefined ? fmtMoneyShort(f.animal.purchasePrice) : '—'} />}
                {money && <MiniStat label={tab === 'active' ? 'Hozirgi qiymat' : 'Sotilgan narx'} value={f.valueNow !== undefined ? fmtMoneyShort(f.valueNow) : '—'} />}
              </div>
              {(money || tab === 'active') && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-2 px-3 py-2 text-[13px]">
                  {money && (
                    <span className={cx('font-bold', (f.profitNow ?? 0) < 0 ? 'text-danger' : 'text-ok')}>Foyda: {f.profitNow !== undefined ? fmtMoneyShort(f.profitNow) : '—'}</span>
                  )}
                  {tab === 'active' &&
                    (f.daysToTarget === 0 ? (
                      <Badge tone="ok">Sotuvga tayyor</Badge>
                    ) : f.targetDate ? (
                      <span className="text-muted">
                        AI: <b className="text-ink">{fmtDateShort(f.targetDate)}</b> ({f.daysToTarget} kun)
                      </span>
                    ) : (
                      <span className="text-faint">Vazn yetarli emas</span>
                    ))}
                </div>
              )}
            </Card>
          ))}
        </div>
        <Card pad={false} className="hidden overflow-x-auto md:block">
          <table className="tbl min-w-[980px]">
            <thead>
              <tr>
                <th>Buqa</th>
                <th>Kirgan</th>
                <th className="r">Kirgandagi</th>
                <th className="r">{tab === 'active' ? 'Hozir' : 'Sotuvda'}</th>
                <th className="r">Kunlik o‘sish</th>
                {money && <th className="r">Olingan narx</th>}
                {money && <th className="r">Yem xarajati</th>}
                {money && <th className="r">{tab === 'active' ? 'Hozirgi qiymat' : 'Sotilgan narx'}</th>}
                {money && <th className="r">Foyda</th>}
                {tab === 'active' && <th>AI taxmin</th>}
              </tr>
            </thead>
            <tbody>
              {list.map((f) => (
                <tr key={f.animal.id}>
                  <td className="min-w-[190px]">
                    <AnimalMini animal={f.animal} sub={`${f.animal.breed}${f.animal.seller ? ` · ${f.animal.seller}` : ''}`} />
                  </td>
                  <td className="whitespace-nowrap">
                    {fmtDate(f.animal.fatteningStart ?? f.animal.purchaseDate)}
                    <div className="text-[12px] text-muted">{f.days} kun</div>
                  </td>
                  <td className="r">{fmtNum(f.entryWeight)} kg</td>
                  <td className="r font-semibold">
                    {fmtNum(f.weight)} kg
                    {f.weight && f.entryWeight ? <div className="text-[12px] font-medium text-ok">+{fmtNum(f.weight - f.entryWeight)} kg</div> : null}
                  </td>
                  <td className={cx('r font-semibold', f.adg !== undefined && f.adg < 0.7 ? 'text-danger' : 'text-ink')}>{f.adg !== undefined ? `${f.adg.toFixed(2).replace('.', ',')} kg` : '—'}</td>
                  {money && <td className="r">{fmtMoney(f.animal.purchasePrice)}</td>}
                  {money && (
                    <td className="r">
                      {fmtMoney(f.feedCost)}
                      {f.feedCostPerKg ? <div className="text-[11.5px] text-muted">{fmtNum(f.feedCostPerKg)} so‘m/kg</div> : null}
                    </td>
                  )}
                  {money && <td className="r">{fmtMoney(f.valueNow)}</td>}
                  {money && <td className={cx('r font-bold', (f.profitNow ?? 0) < 0 ? 'text-danger' : 'text-ok')}>{f.profitNow !== undefined ? fmtMoney(f.profitNow) : '—'}</td>}
                  {tab === 'active' && (
                    <td className="min-w-[170px]">
                      {f.daysToTarget === 0 ? (
                        <Badge tone="ok">Sotuvga tayyor</Badge>
                      ) : f.targetDate ? (
                        <div className="text-[12.5px]">
                          <b className="text-ink">{fmtDateShort(f.targetDate)}</b> <span className="text-muted">({f.daysToTarget} kun)</span>
                          {money && f.profitAtTarget !== undefined && <div className={cx('font-semibold', f.profitAtTarget < 0 ? 'text-danger' : 'text-ok')}>foyda ≈ {fmtMoneyShort(f.profitAtTarget)}</div>}
                        </div>
                      ) : (
                        <span className="text-[12px] text-faint">Vazn yetarli emas</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        </>
      )}

      <p className="text-[12px] text-faint">
        AI taxmin oxirgi 60 kundagi vazn o‘lchovlari (chiziqli regressiya) va joriy ratsion narxi asosida. Tirik vazn narxi: {fmtNum(s.livePricePerKg)} so‘m/kg, maqsad vazn: {s.targetSaleWeight} kg — Sozlamalarda o‘zgartiring.
      </p>

      <AnimalForm open={adding} onClose={() => setAdding(false)} presetType="bull" />
      <WeightForm open={weigh} onClose={() => setWeigh(false)} />
    </div>
  )
}
