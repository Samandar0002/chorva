import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Sparkles } from 'lucide-react'
import { useAuth, useData } from '../context/app'
import {
  alerts as getAlerts,
  activeAnimals,
  bullForecast,
  feedStocks,
  financeSummary,
  herdCounts,
  insights,
  milkBetween,
  periodRange,
  previousRange,
  usageBetween,
  feedPrice,
  expectedCalving,
  breedingsOf,
  type Period,
  TYPE_LABEL_PLURAL,
  settingsOf,
  isFattening,
} from '../lib/calc'
import { daysBetween, fmtDateShort, fmtKg, fmtMoney, fmtMoneyShort, fmtNum, pct, sum, todayISO } from '../lib/format'
import type { AnimalType } from '../lib/types'
import { Badge, Card, Empty, Icon3D, ProgressBar, SectionTitle, Spinner, Stat, cx, toneClass } from '../components/ui'
import { PeriodBar } from '../components/period'
import { AreaSeries, Donut, IncomeExpenseChart } from '../components/charts'
import { AnimalMini, AnimalPhoto } from '../components/animals'

export default function Dashboard() {
  const { user, role } = useAuth()
  const { data, loading, sees } = useData()
  const [period, setPeriod] = useState<Period>('month')
  const [anchor, setAnchor] = useState(todayISO())
  const today = todayISO()
  const showMoney = sees('transactions')

  const range = useMemo(() => periodRange(period, anchor), [period, anchor])
  const chartRange = useMemo(() => (period === 'day' ? periodRange('week', anchor) : range), [period, anchor, range])
  const prev = useMemo(() => previousRange(period, anchor, today), [period, anchor, today])

  const m = useMemo(() => {
    const fin = financeSummary(data, range)
    const finPrev = financeSummary(data, prev)
    const milk = milkBetween(data, range.from, range.to)
    const milkPrev = milkBetween(data, prev.from, prev.to)
    const upTo = range.to < today ? range.to : today
    const use = range.from <= today ? usageBetween(data, range.from, upTo) : new Map<string, number>()
    const feedKg = sum([...use.values()])
    const feedCost = sum([...use.entries()].map(([id, kg]) => kg * feedPrice(data, id)))
    const series = chartRange.buckets.map((b) => {
      const f = financeSummary(data, b)
      const future = b.from > today
      return { label: b.label, income: f.income, expense: f.expense, milk: future ? (null as unknown as number) : Math.round(milkBetween(data, b.from, b.to)) }
    })
    return { fin, finPrev, milk, milkPrev, feedKg, feedCost, series }
  }, [data, range, prev, chartRange, today])

  const herd = herdCounts(data)
  const al = useMemo(() => getAlerts(data), [data])
  const ins = useMemo(() => insights(data), [data])
  const stocks = useMemo(() => feedStocks(data).filter((s) => s.dailyUse > 0 || s.stock > 0).sort((a, b) => a.daysLeft - b.daysLeft), [data])
  const bulls = useMemo(() => activeAnimals(data).filter(isFattening).map((b) => bullForecast(data, b)), [data])
  const calvings = useMemo(() => {
    const s = settingsOf(data)
    const out: { id: string; due: string }[] = []
    for (const a of activeAnimals(data)) {
      const last = breedingsOf(data, a.id).pop()
      if (last && last.result === 'pregnant' && !last.calvingDate) out.push({ id: a.id, due: expectedCalving(last, s) })
    }
    return out.sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5)
  }, [data])

  if (loading) return <Spinner />

  const trend = (now: number, before: number, higherIsGood = true) => {
    if (!before) return null
    const v = (now - before) / Math.abs(before)
    return { value: pct(v), good: higherIsGood ? v >= 0 : v <= 0 }
  }
  const hour = new Date().getHours()
  const greet = hour < 11 ? 'Xayrli tong' : hour < 18 ? 'Xayrli kun' : 'Xayrli kech'

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-extrabold tracking-tight text-ink sm:text-[28px]">
            {greet}, {user?.fullName.split(' ')[0]}
          </h1>
          <p className="mt-0.5 text-[13.5px] text-muted">Fermangizdagi holat va ko‘rsatkichlar</p>
        </div>
        <PeriodBar period={period} anchor={anchor} onPeriod={setPeriod} onAnchor={setAnchor} />
      </div>

      <div className={cx('grid gap-3', showMoney ? 'grid-cols-2 md:grid-cols-3 xl:grid-cols-6' : 'grid-cols-2 md:grid-cols-4')}>
        {showMoney && (
          <>
            <Stat label="Kirim" value={fmtMoneyShort(m.fin.income)} sub="so‘m" trend={trend(m.fin.income, m.finPrev.income)} icon={<Icon3D name="money" size={30} />} />
            <Stat label="Chiqim" value={fmtMoneyShort(m.fin.expense)} sub="so‘m" trend={trend(m.fin.expense, m.finPrev.expense, false)} icon={<Icon3D name="moneyWings" size={30} />} />
            <Stat label="Sof foyda" value={fmtMoneyShort(m.fin.profit)} tone={m.fin.profit < 0 ? 'danger' : 'ok'} sub="so‘m" trend={trend(m.fin.profit, m.finPrev.profit)} icon={<Icon3D name={m.fin.profit < 0 ? 'chartDown' : 'chartUp'} size={30} />} />
          </>
        )}
        <Stat label="Sut" value={`${fmtNum(m.milk)} l`} trend={trend(m.milk, m.milkPrev)} sub={herd.lactating ? `${herd.lactating} sigir sog‘inda` : undefined} icon={<Icon3D name="milk" size={30} />} />
        <Stat label="Yem sarfi" value={fmtKg(m.feedKg)} sub={showMoney ? `≈ ${fmtMoneyShort(m.feedCost)} so‘m` : 'ratsion bo‘yicha'} icon={<Icon3D name="hay" size={30} />} />
        <Stat label="Bosh soni" value={`${herd.total} bosh`} sub={`${herd.cow} sigir · ${herd.bull} buqa · ${herd.calf} buzoq`} icon={<Icon3D name="cow" size={30} />} />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {(['cow', 'heifer', 'bull', 'calf'] as AnimalType[]).map((t) => {
          const sample = activeAnimals(data).find((a) => a.type === t && a.photo) ?? activeAnimals(data).find((a) => a.type === t) ?? { id: t, type: t, breed: t === 'cow' ? 'Golshtin' : '' }
          return (
            <Link key={t} to={`/hayvonlar?tur=${t}`} className="card group flex items-center gap-3 p-2.5 pr-3.5 transition-all hover:-translate-y-0.5">
              <AnimalPhoto animal={sample as never} className="h-14 w-14 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-medium text-muted">{TYPE_LABEL_PLURAL[t]}</p>
                <p className="num text-[22px] font-extrabold leading-tight text-ink">{herd[t]}</p>
              </div>
              <ArrowRight size={16} className="text-faint transition-transform group-hover:translate-x-0.5" />
            </Link>
          )
        })}
      </div>

      {showMoney && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <SectionTitle title="Kirim va chiqim" sub={period === 'day' ? 'Shu hafta, kunlar kesimida' : undefined} icon={<Icon3D name="bar" size={28} />} action={<Link to="/moliya" className="text-[12.5px] font-semibold text-primary">Batafsil →</Link>} />
            <IncomeExpenseChart data={m.series} />
          </Card>
          <Card>
            <SectionTitle title="Xarajatlar tarkibi" sub={fmtMoney(m.fin.expense)} icon={<Icon3D name="receipt" size={28} />} />
            {m.fin.expenseByCat.length ? <Donut data={m.fin.expenseByCat} /> : <Empty title="Bu davrda xarajat yo‘q" />}
          </Card>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <SectionTitle title="Sut dinamikasi" sub={`Jami ${fmtNum(sum(m.series.map((x) => x.milk ?? 0)))} litr`} icon={<Icon3D name="milk" size={28} />} action={<Link to="/sut" className="text-[12.5px] font-semibold text-primary">Sog‘in →</Link>} />
          <AreaSeries data={m.series} dataKey="milk" name="Sut" unit="l" color="var(--chart-3)" />
        </Card>
        <Card className="border-primary/30 bg-gradient-to-br from-primary-soft/60 to-surface">
          <SectionTitle title="AI taxminlar" sub="Ma’lumotlaringiz asosida hisoblangan" icon={<Icon3D name="robot" size={30} fallback={<Sparkles size={18} />} />} />
          <div className="flex flex-col gap-2.5">
            {ins.length ? (
              ins.map((i) => (
                <div key={i.id} className="rounded-2xl border border-line bg-surface p-3">
                  <div className="mb-1 flex items-center gap-2">
                    <span className={cx('h-2 w-2 rounded-full', i.tone === 'danger' ? 'bg-danger' : i.tone === 'warn' ? 'bg-warn' : 'bg-ok')} />
                    <p className="text-[13px] font-bold text-ink">{i.title}</p>
                  </div>
                  <p className="text-[12.8px] leading-relaxed text-muted">{i.text}</p>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted">Taxmin uchun ma’lumot yetarli emas. Vazn, sut va yem xaridlarini kiriting.</p>
            )}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Card>
          <SectionTitle title="Eslatmalar" sub={al.length ? `${al.length} ta` : undefined} icon={<Icon3D name="bell" size={28} />} />
          {al.length ? (
            <ul className="-mx-1 flex max-h-[360px] flex-col gap-1.5 overflow-y-auto px-1">
              {al.slice(0, 14).map((a) => (
                <li key={a.id}>
                  <Link to={a.link ?? '/'} className={cx('block rounded-xl px-3 py-2.5 transition-opacity hover:opacity-85', toneClass(a.tone))}>
                    <p className="text-[13px] font-semibold">{a.title}</p>
                    {a.detail && <p className="mt-0.5 text-[12px] opacity-85">{a.detail}</p>}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Hammasi joyida" text="Shoshilinch ish yo‘q" />
          )}
        </Card>

        <Card>
          <SectionTitle title="Ombor: qancha kunga yetadi" icon={<Icon3D name="package" size={28} />} action={<Link to="/ombor" className="text-[12.5px] font-semibold text-primary">Ombor →</Link>} />
          {stocks.length ? (
            <ul className="flex flex-col gap-3">
              {stocks.slice(0, 7).map((s) => {
                const days = Number.isFinite(s.daysLeft) ? Math.floor(s.daysLeft) : null
                const tone = days === null ? 'muted' : days <= 3 ? 'danger' : days <= (s.feed.minDays ?? 10) ? 'warn' : 'ok'
                return (
                  <li key={s.feed.id}>
                    <div className="mb-1 flex items-baseline justify-between gap-2 text-[13px]">
                      <span className="truncate font-semibold text-ink">{s.feed.name}</span>
                      <span className="num shrink-0 text-muted">
                        {fmtKg(s.stock)} · <b className={cx(tone === 'danger' ? 'text-danger' : tone === 'warn' ? 'text-warn' : 'text-ok')}>{days === null ? 'sarflanmaydi' : `${days} kun`}</b>
                      </span>
                    </div>
                    <ProgressBar value={days === null ? 1 : Math.min(1, days / 60)} tone={tone} />
                  </li>
                )
              })}
            </ul>
          ) : (
            <Empty title="Omborda yem yo‘q" text="Yem turlari va xaridlarni qo‘shing" />
          )}
        </Card>

        <Card>
          <SectionTitle title="Bo‘rdoqi buqalar" sub={bulls.length ? `${bulls.length} bosh` : undefined} icon={<Icon3D name="ox" size={28} />} action={<Link to="/bordoqi" className="text-[12.5px] font-semibold text-primary">Barchasi →</Link>} />
          {bulls.length ? (
            <ul className="flex flex-col gap-1">
              {bulls
                .sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0))
                .slice(0, 6)
                .map((b) => (
                  <li key={b.animal.id}>
                    <AnimalMini
                      animal={b.animal}
                      sub={`${fmtNum(b.weight)} kg · ${b.adg !== undefined ? `${b.adg.toFixed(2).replace('.', ',')} kg/kun` : '—'}`}
                      right={
                        b.daysToTarget !== undefined ? (
                          <Badge tone={b.daysToTarget === 0 ? 'ok' : b.daysToTarget <= 30 ? 'info' : 'muted'}>{b.daysToTarget === 0 ? 'Sotuvga tayyor' : `${b.daysToTarget} kunda`}</Badge>
                        ) : undefined
                      }
                    />
                  </li>
                ))}
            </ul>
          ) : (
            <Empty title="Bo‘rdoqida buqa yo‘q" />
          )}
        </Card>
      </div>

      {calvings.length > 0 && (
        <Card>
          <SectionTitle title="Kutilayotgan tug‘ishlar" icon={<Icon3D name="calendar" size={28} />} action={<Link to="/urugantirish" className="text-[12.5px] font-semibold text-primary">Urug‘lantirish →</Link>} />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {calvings.map((c) => {
              const a = data.animals.find((x) => x.id === c.id)
              const left = daysBetween(today, c.due)
              return (
                <div key={c.id} className="rounded-2xl border border-line bg-surface-2 p-2.5">
                  <AnimalMini animal={a} sub={`${fmtDateShort(c.due)} · ${left >= 0 ? `${left} kun qoldi` : `${-left} kun o‘tdi`}`} />
                  <div className="mt-2">
                    <ProgressBar value={1 - Math.max(0, left) / 283} tone={left <= 14 ? 'warn' : 'info'} />
                  </div>
                </div>
              )
            })}
          </div>
        </Card>
      )}

      {role !== 'ADMIN' && role !== 'BUXGALTER' && (
        <p className="text-center text-[12px] text-faint">Moliyaviy ko‘rsatkichlar faqat ferma egasi va buxgalterga ko‘rinadi.</p>
      )}
    </div>
  )
}
