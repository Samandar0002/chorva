import { useRef, useState } from 'react'
import { Download, Upload, Printer, FileJson } from 'lucide-react'
import { useAuth, useData } from '../context/app'
import { COLLECTIONS, type FarmData } from '../lib/types'
import { activeAnimals, adg, animalLabel, bullForecast, currentWeight, feedStocks, financeSummary, milkBetween, milkTotal, periodRange, TYPE_LABEL, usageBetween, type Period } from '../lib/calc'
import { fmtMoney, fmtNum, sum, todayISO } from '../lib/format'
import { download, downloadCSV } from '../lib/csv'
import { uploadFarmData } from '../lib/demo'
import { Button, Card, Icon3D, KV, PageHeader, SectionTitle, Spinner, toast } from '../components/ui'
import { PeriodBar, rangeTitle } from '../components/period'
import { HEALTH_TYPE_LABEL } from '../components/forms'

export default function Reports() {
  const { data, loading, sees, reload } = useData()
  const { token, farm, role } = useAuth()
  const [period, setPeriod] = useState<Period>('month')
  const [anchor, setAnchor] = useState(todayISO())
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const money = sees('transactions')
  const r = periodRange(period, anchor)
  const today = todayISO()

  if (loading) return <Spinner />
  const name = (farm?.farmName ?? 'ferma').replace(/\s+/g, '-')
  const tag = `${r.from}_${r.to}`
  const fin = financeSummary(data, r)
  const use = r.from <= today ? usageBetween(data, r.from, r.to < today ? r.to : today) : new Map<string, number>()

  const reports: { title: string; text: string; icon: Parameters<typeof Icon3D>[0]['name']; run: () => void; hidden?: boolean }[] = [
    {
      title: 'Moliyaviy hisobot',
      text: 'Davr bo‘yicha barcha kirim va chiqimlar',
      icon: 'money',
      hidden: !money,
      run: () =>
        downloadCSV(`${name}-moliya-${tag}`, data.transactions.filter((t) => t.date >= r.from && t.date <= r.to).sort((a, b) => a.date.localeCompare(b.date)), [
          { key: 'd', label: 'Sana', value: (t) => t.date },
          { key: 'k', label: 'Turi', value: (t) => (t.kind === 'income' ? 'Kirim' : 'Chiqim') },
          { key: 'c', label: 'Turkum', value: (t) => t.category },
          { key: 'a', label: 'Summa', value: (t) => (t.kind === 'income' ? t.amount : -t.amount) },
          { key: 'n', label: 'Izoh', value: (t) => t.note },
        ]),
    },
    {
      title: 'Podaning holati',
      text: 'Har bir hayvon: vazn, o‘sish, sog‘liq',
      icon: 'cow',
      run: () =>
        downloadCSV(`${name}-poda-${today}`, activeAnimals(data), [
          { key: 't', label: 'Ear-tag', value: (a) => a.tagNo },
          { key: 'n', label: 'Laqabi', value: (a) => a.name },
          { key: 'ty', label: 'Turi', value: (a) => TYPE_LABEL[a.type] },
          { key: 'b', label: 'Zoti', value: (a) => a.breed },
          { key: 'bd', label: 'Tug‘ilgan', value: (a) => a.birthDate },
          { key: 'w', label: 'Vazni', value: (a) => currentWeight(data, a) },
          { key: 'g', label: 'Kunlik o‘sish', value: (a) => adg(data, a)?.toFixed(2) },
          { key: 'h', label: 'Sog‘lig‘i', value: (a) => a.health },
          { key: 'gr', label: 'Guruh', value: (a) => a.group },
        ]),
    },
    {
      title: 'Sut hisoboti',
      text: 'Kunlik sog‘im har bir sigir bo‘yicha',
      icon: 'milk',
      run: () =>
        downloadCSV(`${name}-sut-${tag}`, data.milk.filter((m) => m.date >= r.from && m.date <= r.to).sort((a, b) => a.date.localeCompare(b.date)), [
          { key: 'd', label: 'Sana', value: (m) => m.date },
          { key: 'a', label: 'Sigir', value: (m) => animalLabel(data.animals.find((x) => x.id === m.animalId)) },
          { key: 'm', label: 'Ertalab', value: (m) => m.morning },
          { key: 'e', label: 'Kechqurun', value: (m) => m.evening },
          { key: 't', label: 'Jami', value: (m) => milkTotal(m) },
        ]),
    },
    {
      title: 'Bo‘rdoqi natijalari',
      text: 'Buqalar: xarajat, vazn, foyda, AI taxmin',
      icon: 'ox',
      run: () =>
        downloadCSV(`${name}-bordoqi-${today}`, data.animals.filter((a) => a.type === 'bull').map((a) => bullForecast(data, a)), [
          { key: 't', label: 'Buqa', value: (f) => animalLabel(f.animal) },
          { key: 's', label: 'Holati', value: (f) => f.animal.status },
          { key: 'ew', label: 'Kirgandagi vazn', value: (f) => f.entryWeight },
          { key: 'w', label: 'Vazn', value: (f) => f.weight },
          { key: 'g', label: 'Kunlik o‘sish', value: (f) => f.adg?.toFixed(2) },
          { key: 'tc', label: 'Jami xarajat', value: (f) => Math.round(f.totalCost) },
          { key: 'v', label: 'Qiymat/sotuv', value: (f) => (f.valueNow ? Math.round(f.valueNow) : '') },
          { key: 'p', label: 'Foyda', value: (f) => (f.profitNow !== undefined ? Math.round(f.profitNow) : '') },
          { key: 'td', label: 'Maqsad vaznga yetish', value: (f) => f.targetDate },
        ]),
    },
    {
      title: 'Yem sarfi va qoldiq',
      text: 'Har bir yem: kelgan, yeyilgan, qoldiq',
      icon: 'hay',
      run: () =>
        downloadCSV(`${name}-yem-${tag}`, feedStocks(data), [
          { key: 'n', label: 'Yem', value: (s) => s.feed.name },
          { key: 'u', label: 'Davrda yeyilgan (kg)', value: (s) => Math.round(use.get(s.feed.id) ?? 0) },
          { key: 's', label: 'Hozirgi qoldiq (kg)', value: (s) => Math.round(s.stock) },
          { key: 'd', label: 'Kunlik sarf (kg)', value: (s) => Math.round(s.dailyUse * 10) / 10 },
          { key: 'l', label: 'Necha kunga yetadi', value: (s) => (Number.isFinite(s.daysLeft) ? Math.floor(s.daysLeft) : '') },
        ]),
    },
    {
      title: 'Veterinariya jurnali',
      text: 'Emlash, davolash, ko‘riklar',
      icon: 'syringe',
      run: () =>
        downloadCSV(`${name}-veterinariya-${tag}`, data.health.filter((h) => h.date >= r.from && h.date <= r.to), [
          { key: 'd', label: 'Sana', value: (h) => h.date },
          { key: 'a', label: 'Hayvon', value: (h) => animalLabel(data.animals.find((x) => x.id === h.animalId)) },
          { key: 't', label: 'Turi', value: (h) => HEALTH_TYPE_LABEL[h.type] },
          { key: 'n', label: 'Nomi', value: (h) => h.title },
          { key: 'dr', label: 'Dori', value: (h) => h.drug },
          { key: 'c', label: 'Narxi', value: (h) => h.cost },
        ]),
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Hisobot va eksport" sub="Excel’da ochiladigan CSV fayllar, chop etish va zaxira nusxa" icon={<Icon3D name="clipboard" size={42} />} actions={<Button variant="secondary" icon={<Printer size={15} />} onClick={() => window.print()}>Chop etish</Button>} />
      <PeriodBar period={period} anchor={anchor} onPeriod={setPeriod} onAnchor={setAnchor} />

      <Card>
        <SectionTitle title={`Qisqa hisobot — ${rangeTitle(period, anchor)}`} icon={<Icon3D name="bar" size={26} />} />
        <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
          <div>
            <KV k="Fermadagi bosh soni" v={`${activeAnimals(data).length} bosh`} />
            <KV k="Sut" v={`${fmtNum(milkBetween(data, r.from, r.to))} litr`} />
            <KV k="Yeyilgan yem" v={`${fmtNum(sum([...use.values()]))} kg`} />
            <KV k="Tug‘ilgan buzoqlar" v={data.animals.filter((a) => a.origin === 'born' && a.birthDate && a.birthDate >= r.from && a.birthDate <= r.to).length} />
            <KV k="Sotilgan / chiqib ketgan" v={data.animals.filter((a) => a.exitDate && a.exitDate >= r.from && a.exitDate <= r.to).length} />
          </div>
          {money && (
            <div>
              <KV k="Kirim" v={fmtMoney(fin.income)} />
              <KV k="Chiqim" v={fmtMoney(fin.expense)} />
              <KV k="Sof foyda" v={<span className={fin.profit < 0 ? 'text-danger' : 'text-ok'}>{fmtMoney(fin.profit)}</span>} />
              {fin.expenseByCat.slice(0, 3).map((c) => (
                <KV key={c.name} k={`· ${c.name}`} v={fmtMoney(c.value)} />
              ))}
            </div>
          )}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {reports
          .filter((x) => !x.hidden)
          .map((x) => (
            <button key={x.title} onClick={x.run} className="card flex items-center gap-3.5 p-4 text-left transition-all hover:-translate-y-0.5 hover:border-primary">
              <Icon3D name={x.icon} size={40} />
              <div className="min-w-0 flex-1">
                <p className="text-[14.5px] font-bold text-ink">{x.title}</p>
                <p className="text-[12.5px] text-muted">{x.text}</p>
              </div>
              <Download size={18} className="text-primary" />
            </button>
          ))}
      </div>

      {role === 'ADMIN' && (
        <Card>
          <SectionTitle title="Zaxira nusxa (backup)" sub="Barcha ma’lumotlarni bitta faylga saqlang yoki boshqa qurilmaga ko‘chiring" icon={<Icon3D name="inbox" size={28} />} />
          <div className="flex flex-wrap gap-2">
            <Button
              icon={<FileJson size={15} />}
              onClick={() => {
                download(`${name}-zaxira-${today}.json`, JSON.stringify({ app: 'chorva', version: 2, farm: farm?.farmName, exportedAt: new Date().toISOString(), data }, null, 1), 'application/json')
                toast('Zaxira fayl yuklab olindi')
              }}
            >
              Zaxira faylini yuklab olish
            </Button>
            <Button variant="secondary" icon={<Upload size={15} />} loading={busy} onClick={() => fileRef.current?.click()}>
              Zaxiradan tiklash
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file || !token || !farm) return
                setBusy(true)
                try {
                  const parsed = JSON.parse(await file.text())
                  const d: FarmData = parsed.data ?? parsed
                  if (!COLLECTIONS.some((c) => Array.isArray((d as unknown as Record<string, unknown>)[c]))) throw new Error('Fayl Chorva zaxirasi emas')
                  const clean = Object.fromEntries(COLLECTIONS.map((c) => [c, Array.isArray(d[c]) ? d[c] : []])) as unknown as FarmData
                  await uploadFarmData(token, farm.farmId, clean)
                  await reload()
                  toast('Ma’lumotlar tiklandi (mavjudlari bilan birlashtirildi)')
                } catch (err) {
                  toast(err instanceof Error ? err.message : 'Fayl o‘qilmadi', 'danger')
                } finally {
                  setBusy(false)
                }
              }}
            />
          </div>
          <p className="mt-2 text-[12px] text-faint">Tiklashda fayldagi yozuvlar joriy fermaga qo‘shiladi; bir xil ID’li yozuvlar yangilanadi.</p>
        </Card>
      )}
    </div>
  )
}
