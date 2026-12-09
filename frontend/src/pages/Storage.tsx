import { useMemo, useState } from 'react'
import { Plus, Truck, Pencil, MinusCircle, Trash2 } from 'lucide-react'
import { useData } from '../context/app'
import type { FeedPurchase } from '../lib/types'
import { feedStocks, usageBetween, periodRange, type Period } from '../lib/calc'
import { fmtDate, fmtKg, fmtMoney, fmtMoneyShort, fmtNum, sum, todayISO } from '../lib/format'
import { downloadCSV } from '../lib/csv'
import { Badge, Button, Card, ConfirmButton, Empty, ExportButton, Icon3D, PageHeader, ProgressBar, SectionTitle, Segmented, Spinner, Stat, cx } from '../components/ui'
import { FEED_CAT_LABEL, FeedAdjustForm, FeedForm, FeedPurchaseForm } from '../components/forms'
import { PeriodBar } from '../components/period'
import { MiniBars } from '../components/charts'
import type { Icon3DName } from '../lib/photos'

const CAT_ICON: Record<string, Icon3DName> = { silos: 'corn', somon: 'hay', pichan: 'seedling', yem: 'package', kombikorm: 'package', kepak: 'hay', shrot: 'package', mineral: 'droplet', sut: 'bottle', boshqa: 'package' }

export default function Storage() {
  const { data, loading, can, remove, sees } = useData()
  const money = sees('transactions')
  const today = todayISO()
  const [tab, setTab] = useState<'stock' | 'purchases'>('stock')
  const [feedForm, setFeedForm] = useState<{ open: boolean; id?: string }>({ open: false })
  const [buy, setBuy] = useState<{ open: boolean; feedId?: string; initial?: FeedPurchase }>({ open: false })
  const [adj, setAdj] = useState<{ open: boolean; feedId?: string }>({ open: false })
  const [period, setPeriod] = useState<Period>('month')
  const [anchor, setAnchor] = useState(today)

  const stocks = useMemo(() => feedStocks(data), [data])
  const totalValue = sum(stocks.map((s) => s.value))
  const dailyCost = sum(stocks.map((s) => s.dailyUse * s.avgPrice))
  const lowest = [...stocks].filter((s) => s.dailyUse > 0).sort((a, b) => a.daysLeft - b.daysLeft)[0]
  const range = periodRange(period === 'day' ? 'week' : period, anchor)
  const usageSeries = useMemo(
    () =>
      range.buckets.map((b) => {
        if (b.from > today) return { label: b.label, kg: 0 }
        const u = usageBetween(data, b.from, b.to < today ? b.to : today)
        return { label: b.label, kg: Math.round(sum([...u.values()])) }
      }),
    [data, range, today],
  )
  const purchasesInRange = data.feedPurchases.filter((p) => p.date >= range.from && p.date <= range.to)
  const need30 = stocks.filter((s) => s.dailyUse > 0).map((s) => ({ s, need: Math.max(0, s.dailyUse * 30 - s.stock) })).filter((x) => x.need > 0)

  if (loading) return <Spinner />

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Ombor: yem-xashak"
        sub="Qancha bor, kuniga qancha ketadi, qachon tugaydi"
        icon={<Icon3D name="package" size={42} />}
        actions={
          <>
            <ExportButton
              onClick={() =>
                tab === 'stock'
                  ? downloadCSV('ombor-qoldiq', stocks, [
                      { key: 'n', label: 'Yem', value: (s) => s.feed.name },
                      { key: 'c', label: 'Turkum', value: (s) => FEED_CAT_LABEL[s.feed.category] },
                      { key: 'p', label: 'Jami kelgan (kg)', value: (s) => Math.round(s.purchased) },
                      { key: 'u', label: 'Sarflangan (kg)', value: (s) => Math.round(s.consumed) },
                      { key: 's', label: 'Qoldiq (kg)', value: (s) => Math.round(s.stock) },
                      { key: 'd', label: 'Kunlik sarf (kg)', value: (s) => Math.round(s.dailyUse * 10) / 10 },
                      { key: 'l', label: 'Necha kunga yetadi', value: (s) => (Number.isFinite(s.daysLeft) ? Math.floor(s.daysLeft) : '') },
                      { key: 'r', label: 'Tugash sanasi', value: (s) => s.runOutDate },
                      { key: 'ap', label: 'O‘rtacha narx (so‘m/kg)', value: (s) => Math.round(s.avgPrice) },
                      { key: 'v', label: 'Qoldiq qiymati', value: (s) => Math.round(s.value) },
                    ])
                  : downloadCSV<FeedPurchase>('yem-xaridlari', [...data.feedPurchases].sort((a, b) => b.date.localeCompare(a.date)), [
                      { key: 'd', label: 'Sana', value: (p) => p.date },
                      { key: 'f', label: 'Yem', value: (p) => data.feeds.find((f) => f.id === p.feedId)?.name },
                      { key: 'q', label: 'Miqdor (kg)', value: (p) => p.qtyKg },
                      { key: 'p', label: 'Narx (so‘m/kg)', value: (p) => p.pricePerKg },
                      { key: 't', label: 'Jami (so‘m)', value: (p) => Math.round(p.qtyKg * p.pricePerKg) },
                      { key: 's', label: 'Yetkazib beruvchi', value: (p) => p.supplier },
                    ])
              }
            />
            {can('feeds') && (
              <Button variant="secondary" icon={<Plus size={15} />} onClick={() => setFeedForm({ open: true })}>
                Yem turi
              </Button>
            )}
            {can('feedPurchases') && (
              <Button icon={<Truck size={16} />} onClick={() => setBuy({ open: true })}>
                Olib kelindi
              </Button>
            )}
          </>
        }
      />

      <div className={cx('grid gap-3', money ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-2')}>
        <Stat label="Eng tez tugaydigan" value={lowest ? `${Math.floor(lowest.daysLeft)} kun` : '—'} sub={lowest ? `${lowest.feed.name} · ${fmtDate(lowest.runOutDate)}` : undefined} tone={lowest && lowest.daysLeft <= 7 ? 'danger' : undefined} icon={<Icon3D name="hourglass" size={28} />} />
        <Stat label="Kunlik sarf" value={fmtKg(sum(stocks.map((s) => s.dailyUse)))} sub={money ? `${fmtMoney(dailyCost)} / kun` : undefined} icon={<Icon3D name="hay" size={28} />} />
        {money && <Stat label="Oylik yem xarajati (taxmin)" value={fmtMoneyShort(dailyCost * 30)} sub="so‘m, joriy ratsion bo‘yicha" icon={<Icon3D name="receipt" size={28} />} />}
        {money && <Stat label="Ombordagi yem qiymati" value={fmtMoneyShort(totalValue)} sub="so‘m" icon={<Icon3D name="money" size={28} />} />}
      </div>

      {need30.length > 0 && (
        <Card className="border-primary/30 bg-gradient-to-br from-primary-soft/60 to-surface">
          <SectionTitle title="AI taxmin: 30 kunlik zaxira uchun nima olish kerak" icon={<Icon3D name="robot" size={28} />} />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {need30.map(({ s, need }) => (
              <div key={s.feed.id} className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-semibold text-ink">{s.feed.name}</p>
                  <p className="text-[12px] text-muted">{Math.floor(s.daysLeft)} kunga yetadi</p>
                </div>
                <div className="text-right">
                  <p className="num text-[14px] font-bold text-ink">+{fmtKg(Math.ceil(need / 50) * 50)}</p>
                  {money && <p className="text-[12px] text-muted">≈ {fmtMoneyShort(need * s.avgPrice)}</p>}
                </div>
              </div>
            ))}
          </div>
          {money && <p className="mt-3 text-[13px] font-semibold text-ink">Jami ≈ {fmtMoney(sum(need30.map((x) => x.need * x.s.avgPrice)))}</p>}
        </Card>
      )}

      <Segmented value={tab} onChange={setTab} options={[{ value: 'stock', label: 'Qoldiq', count: data.feeds.length }, { value: 'purchases', label: 'Kelgan yemlar', count: data.feedPurchases.length }]} />

      {tab === 'stock' ? (
        stocks.length === 0 ? (
          <Card>
            <Empty title="Yem turlari qo‘shilmagan" text="Silos, somon, pichan, kombikorm… turlarini qo‘shing, keyin har safar olib kelinganda kiriting." action={can('feeds') && <Button onClick={() => setFeedForm({ open: true })}>Yem turi qo‘shish</Button>} />
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {stocks.map((s) => {
              const days = Number.isFinite(s.daysLeft) ? Math.floor(s.daysLeft) : null
              const tone = days === null ? 'muted' : days <= 3 ? 'danger' : days <= (s.feed.minDays ?? 10) ? 'warn' : 'ok'
              return (
                <Card key={s.feed.id} className="flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <Icon3D name={CAT_ICON[s.feed.category] ?? 'package'} size={36} />
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-bold text-ink">{s.feed.name}</p>
                        <p className="text-[12px] text-muted">{FEED_CAT_LABEL[s.feed.category]}</p>
                      </div>
                    </div>
                    <Badge tone={tone}>{days === null ? 'sarflanmaydi' : `${days} kunga`}</Badge>
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-baseline justify-between">
                      <span className="num text-[22px] font-extrabold text-ink">{fmtKg(s.stock)}</span>
                      <span className="text-[12.5px] text-muted">kuniga {fmtNum(s.dailyUse, 1)} kg</span>
                    </div>
                    <ProgressBar value={days === null ? 1 : Math.min(1, days / 60)} tone={tone} />
                    <p className="mt-1.5 text-[12px] text-muted">{s.runOutDate ? `Tugash sanasi: ${fmtDate(s.runOutDate)}` : 'Ratsionda ishlatilmayapti'}</p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center text-[11.5px]">
                    <div className="rounded-xl bg-surface-2 py-1.5">
                      <p className="num font-bold text-ink">{fmtKg(s.purchased)}</p>
                      <p className="text-muted">kelgan</p>
                    </div>
                    <div className="rounded-xl bg-surface-2 py-1.5">
                      <p className="num font-bold text-ink">{fmtKg(s.consumed)}</p>
                      <p className="text-muted">yeyildi</p>
                    </div>
                    <div className="rounded-xl bg-surface-2 py-1.5">
                      <p className="num font-bold text-ink">{money ? `${fmtNum(s.avgPrice)}` : '—'}</p>
                      <p className="text-muted">so‘m/kg</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {can('feedPurchases') && (
                      <Button size="sm" variant="soft" icon={<Truck size={14} />} onClick={() => setBuy({ open: true, feedId: s.feed.id })}>
                        Olib kelindi
                      </Button>
                    )}
                    {can('feedAdjusts') && (
                      <Button size="sm" variant="ghost" icon={<MinusCircle size={14} />} onClick={() => setAdj({ open: true, feedId: s.feed.id })}>
                        Tuzatish
                      </Button>
                    )}
                    {can('feeds') && (
                      <Button size="sm" variant="ghost" icon={<Pencil size={14} />} onClick={() => setFeedForm({ open: true, id: s.feed.id })}>
                        Tahrirlash
                      </Button>
                    )}
                  </div>
                </Card>
              )
            })}
          </div>
        )
      ) : (
        <Card pad={false} className="overflow-x-auto">
          {data.feedPurchases.length ? (
            <table className="tbl min-w-[720px]">
              <thead>
                <tr>
                  <th>Sana</th>
                  <th>Yem</th>
                  <th className="r">Miqdori</th>
                  {money && <th className="r">Narxi</th>}
                  {money && <th className="r">Jami</th>}
                  <th>Kimdan</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {[...data.feedPurchases]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((p) => (
                    <tr key={p.id}>
                      <td className="whitespace-nowrap">{fmtDate(p.date)}</td>
                      <td className="font-semibold">{data.feeds.find((f) => f.id === p.feedId)?.name ?? '—'}</td>
                      <td className="r">{fmtKg(p.qtyKg)}</td>
                      {money && <td className="r">{fmtNum(p.pricePerKg)} so‘m</td>}
                      {money && <td className="r font-semibold">{fmtMoney(p.qtyKg * p.pricePerKg)}</td>}
                      <td className="text-muted">{p.supplier ?? '—'}</td>
                      <td className="r whitespace-nowrap">
                        {can('feedPurchases') && (
                          <>
                            <Button size="sm" variant="ghost" onClick={() => setBuy({ open: true, initial: p })}>
                              <Pencil size={14} />
                            </Button>
                            <ConfirmButton onConfirm={() => remove('feedPurchases', p.id)} confirmText="O‘chirish?">
                              <Trash2 size={14} />
                            </ConfirmButton>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          ) : (
            <Empty title="Xarid kiritilmagan" />
          )}
        </Card>
      )}

      <Card>
        <SectionTitle
          title="Yem sarfi"
          sub={`Shu davrda ${fmtKg(sum(usageSeries.map((x) => x.kg)))} yeyildi · ${fmtKg(sum(purchasesInRange.map((p) => p.qtyKg)))} kelgan`}
          icon={<Icon3D name="bar" size={26} />}
          action={<PeriodBar period={period} anchor={anchor} onPeriod={setPeriod} onAnchor={setAnchor} />}
        />
        <MiniBars data={usageSeries} dataKey="kg" unit="kg" color="var(--chart-4)" height={220} />
        <p className="mt-2 text-[12px] text-faint">Sarf har kuni fermadagi hayvonlar soni va ularning ratsioni bo‘yicha avtomatik hisoblanadi. {money && `Bugungi narxda kuniga ${fmtMoney(dailyCost)}.`} Kelasi hafta: ≈ {fmtKg(sum(stocks.map((s) => s.dailyUse)) * 7)}.</p>
      </Card>

      <FeedForm open={feedForm.open} onClose={() => setFeedForm({ open: false })} initial={data.feeds.find((f) => f.id === feedForm.id)} />
      <FeedPurchaseForm open={buy.open} onClose={() => setBuy({ open: false })} feedId={buy.feedId} initial={buy.initial} />
      <FeedAdjustForm open={adj.open} onClose={() => setAdj({ open: false })} feedId={adj.feedId} />
    </div>
  )
}
