import { useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, Zap } from 'lucide-react'
import { useData } from '../context/app'
import type { Transaction } from '../lib/types'
import { EXPENSE_CATEGORIES, financeSummary, INCOME_CATEGORIES, periodRange, previousRange, txIn, type Period, animalLabel } from '../lib/calc'
import { fmtDate, fmtMoney, fmtMoneyShort, pct, todayISO } from '../lib/format'
import { downloadCSV } from '../lib/csv'
import { Badge, Button, Card, ConfirmButton, Empty, ExportButton, Icon3D, PageHeader, SearchBox, SectionTitle, Segmented, Select, Spinner, Stat, cx } from '../components/ui'
import { PeriodBar, rangeTitle } from '../components/period'
import { Donut, IncomeExpenseChart } from '../components/charts'
import { TxForm } from '../components/forms'

export default function Finance() {
  const { data, loading, can, remove, sees } = useData()
  const [period, setPeriod] = useState<Period>('month')
  const [anchor, setAnchor] = useState(todayISO())
  const [kind, setKind] = useState<'all' | 'income' | 'expense'>('all')
  const [cat, setCat] = useState('')
  const [q, setQ] = useState('')
  const [form, setForm] = useState<{ open: boolean; kind?: Transaction['kind']; initial?: Transaction }>({ open: false })

  const range = useMemo(() => periodRange(period, anchor), [period, anchor])
  const chartRange = useMemo(() => (period === 'day' ? periodRange('week', anchor) : range), [period, anchor, range])
  const f = useMemo(() => financeSummary(data, range), [data, range])
  const fp = useMemo(() => financeSummary(data, previousRange(period, anchor, todayISO())), [data, period, anchor])
  const series = useMemo(() => chartRange.buckets.map((b) => ({ label: b.label, ...financeSummary(data, b) })), [data, chartRange])
  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return txIn(data, range)
      .filter((t) => kind === 'all' || t.kind === kind)
      .filter((t) => !cat || t.category === cat)
      .filter((t) => !s || [t.note, t.category, animalLabel(data.animals.find((a) => a.id === t.animalId))].some((v) => v?.toLowerCase().includes(s)))
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [data, range, kind, cat, q])

  if (loading) return <Spinner />
  if (!sees('transactions')) return <Card><Empty title="Moliya bo‘limi faqat ferma egasi va buxgalter uchun" /></Card>

  const tr = (a: number, b: number, good = true) => (b ? { value: pct((a - b) / Math.abs(b)), good: good ? a >= b : a <= b } : null)
  const margin = f.income ? f.profit / f.income : 0

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Kirim-chiqim"
        sub={rangeTitle(period, anchor)}
        icon={<Icon3D name="money" size={42} />}
        actions={
          <>
            <ExportButton
              onClick={() =>
                downloadCSV<Transaction>(`moliya-${range.from}-${range.to}`, list, [
                  { key: 'd', label: 'Sana', value: (t) => t.date },
                  { key: 'k', label: 'Turi', value: (t) => (t.kind === 'income' ? 'Kirim' : 'Chiqim') },
                  { key: 'c', label: 'Turkum', value: (t) => t.category },
                  { key: 'a', label: 'Summa (so‘m)', value: (t) => t.amount },
                  { key: 'l', label: 'Litr', value: (t) => t.liters },
                  { key: 'an', label: 'Hayvon', value: (t) => (t.animalId ? animalLabel(data.animals.find((a) => a.id === t.animalId)) : '') },
                  { key: 'n', label: 'Izoh', value: (t) => t.note },
                  { key: 'au', label: 'Avtomatik', value: (t) => (t.auto ? 'ha' : '') },
                ])
              }
            />
            {can('transactions') && (
              <>
                <Button variant="secondary" icon={<Plus size={15} />} onClick={() => setForm({ open: true, kind: 'income' })}>
                  Kirim
                </Button>
                <Button icon={<Plus size={15} />} onClick={() => setForm({ open: true, kind: 'expense' })}>
                  Xarajat
                </Button>
              </>
            )}
          </>
        }
      />
      <PeriodBar period={period} anchor={anchor} onPeriod={setPeriod} onAnchor={setAnchor} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Kirim" value={fmtMoneyShort(f.income)} sub="so‘m" trend={tr(f.income, fp.income)} icon={<Icon3D name="money" size={28} />} />
        <Stat label="Chiqim" value={fmtMoneyShort(f.expense)} sub="so‘m" trend={tr(f.expense, fp.expense, false)} icon={<Icon3D name="moneyWings" size={28} />} />
        <Stat label="Sof foyda" value={fmtMoneyShort(f.profit)} sub="so‘m" tone={f.profit < 0 ? 'danger' : 'ok'} trend={tr(f.profit, fp.profit)} icon={<Icon3D name={f.profit < 0 ? 'chartDown' : 'chartUp'} size={28} />} />
        <Stat label="Rentabellik" value={f.income ? `${Math.round(margin * 100)}%` : '—'} sub={`${f.count} ta operatsiya`} icon={<Icon3D name="scale" size={28} />} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-3">
          <SectionTitle title="Dinamika" icon={<Icon3D name="bar" size={26} />} />
          <IncomeExpenseChart data={series} height={280} />
        </Card>
        <Card>
          <SectionTitle title="Xarajatlar" sub={fmtMoney(f.expense)} />
          {f.expenseByCat.length ? <Donut data={f.expenseByCat} /> : <Empty title="Xarajat yo‘q" />}
        </Card>
        <Card>
          <SectionTitle title="Daromadlar" sub={fmtMoney(f.income)} />
          {f.incomeByCat.length ? <Donut data={f.incomeByCat} /> : <Empty title="Kirim yo‘q" />}
        </Card>
        <Card>
          <SectionTitle title="Turkumlar jadvali" />
          <div className="-mx-1 overflow-x-auto px-1">
          <table className="tbl">
            <tbody>
              {[...f.incomeByCat.map((x) => ({ ...x, k: 'income' })), ...f.expenseByCat.map((x) => ({ ...x, k: 'expense' }))].map((x) => (
                <tr key={x.k + x.name}>
                  <td>
                    <span className={cx('mr-2 inline-block h-2 w-2 rounded-full', x.k === 'income' ? 'bg-ok' : 'bg-danger')} />
                    {x.name}
                  </td>
                  <td className={cx('r font-semibold', x.k === 'income' ? 'text-ok' : 'text-danger')}>
                    {x.k === 'income' ? '+' : '−'}
                    {fmtMoney(x.value)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </Card>
      </div>

      <Card pad={false} className="overflow-x-auto">
        <div className="flex flex-wrap items-center gap-2 p-4 pb-2">
          <Segmented size="sm" value={kind} onChange={setKind} options={[{ value: 'all', label: 'Hammasi' }, { value: 'income', label: 'Kirim' }, { value: 'expense', label: 'Chiqim' }]} />
          <Select value={cat} onChange={(e) => setCat(e.target.value)} className="!h-9 !w-auto !py-1">
            <option value="">Barcha turkum</option>
            {[...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <SearchBox value={q} onChange={setQ} placeholder="Izoh, hayvon…" className="min-w-[180px] flex-1" />
        </div>
        {list.length ? (
          <table className="tbl sm:min-w-[760px]">
            <thead>
              <tr>
                <th className="hidden sm:table-cell">Sana</th>
                <th>Turkum</th>
                <th className="hidden sm:table-cell">Izoh</th>
                <th className="r">Summa</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((t) => (
                <tr key={t.id}>
                  <td className="hidden whitespace-nowrap sm:table-cell">{fmtDate(t.date)}</td>
                  <td className="max-w-[160px] sm:max-w-none sm:whitespace-nowrap">
                    <Badge tone={t.kind === 'income' ? 'ok' : 'danger'}>{t.category}</Badge>
                    {t.auto && (
                      <span className="ml-1.5 inline-flex items-center gap-0.5 text-[11px] text-faint" title="Avtomatik yaratilgan">
                        <Zap size={11} /> avto
                      </span>
                    )}
                    <div className="mt-1 truncate text-[12px] text-muted sm:hidden">
                      {fmtDate(t.date)}
                      {t.note ? ` · ${t.note}` : ''}
                    </div>
                  </td>
                  <td className="hidden max-w-[360px] truncate text-muted sm:table-cell">{t.note ?? '—'}</td>
                  <td className={cx('r font-bold', t.kind === 'income' ? 'text-ok' : 'text-danger')}>
                    {t.kind === 'income' ? '+' : '−'}
                    <span className="sm:hidden">{fmtMoneyShort(t.amount)}</span>
                    <span className="hidden sm:inline">{fmtMoney(t.amount)}</span>
                  </td>
                  <td className="r whitespace-nowrap">
                    {can('transactions') && !t.auto && (
                      <div className="flex flex-col items-end gap-1 sm:flex-row sm:justify-end">
                        <Button size="sm" variant="ghost" onClick={() => setForm({ open: true, initial: t })}>
                          <Pencil size={14} />
                        </Button>
                        <ConfirmButton onConfirm={() => remove('transactions', t.id)} confirmText="O‘chirish?">
                          <Trash2 size={14} />
                        </ConfirmButton>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty title="Bu davrda yozuv yo‘q" />
        )}
      </Card>
      <p className="text-[12px] text-faint">“avto” belgili yozuvlar yem xaridi, mol sotib olish/sotish, veterinar va urug‘lantirish xarajatlaridan o‘zi yaratiladi — ularni o‘sha bo‘limda o‘zgartiring.</p>

      <TxForm open={form.open} onClose={() => setForm({ open: false })} kind={form.kind} initial={form.initial} />
    </div>
  )
}
