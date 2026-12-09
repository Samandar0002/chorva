import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Camera, Pencil, Scale, Syringe, HandCoins, Plus, Trash2, Baby, Dna, Loader2 } from 'lucide-react'
import { useData } from '../context/app'
import type { Breeding, HealthRec } from '../lib/types'
import {
  adg,
  animalLabel,
  breedingsOf,
  bullForecast,
  cowMilkAvg,
  currentWeight,
  dailyRationCost,
  entryDate,
  expectedCalving,
  feedCostOf,
  lastCalving,
  milkTotal,
  rationFor,
  reproStatus,
  settingsOf,
  TYPE_LABEL,
  weightsOf,
} from '../lib/calc'
import { addDays, ageLabel, daysBetween, fmtDate, fmtDateShort, fmtKg, fmtMoney, fmtNum, sum, todayISO } from '../lib/format'
import { compressImage } from '../lib/image'
import { Badge, Button, Card, ConfirmButton, Empty, Icon3D, KV, MiniStat, SectionTitle, Segmented, Spinner, Stat, cx, toast } from '../components/ui'
import { AnimalMini, AnimalPhoto, EarTag, HEALTH_LABEL, STATUS_LABEL } from '../components/animals'
import { AnimalForm, BreedingForm, CalvingForm, ExitForm, HEALTH_TYPE_LABEL, HealthForm, WeightForm } from '../components/forms'
import { AreaSeries, MultiLine } from '../components/charts'

type Tab = 'main' | 'weight' | 'milk' | 'breeding' | 'health' | 'feed' | 'money' | 'family'

export default function AnimalDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { data, loading, save, remove, can, sees } = useData()
  const a = data.animals.find((x) => x.id === id)
  const s = settingsOf(data)
  const [tab, setTab] = useState<Tab>('main')
  const [modal, setModal] = useState<null | 'edit' | 'weight' | 'health' | 'breeding' | 'exit'>(null)
  const [editHealth, setEditHealth] = useState<HealthRec | undefined>()
  const [editBreeding, setEditBreeding] = useState<Breeding | undefined>()
  const [calving, setCalving] = useState<Breeding | undefined>()
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const today = todayISO()

  const derived = useMemo(() => {
    if (!a) return null
    const weights = weightsOf(data, a.id)
    const g = adg(data, a)
    const w = currentWeight(data, a)
    const ration = rationFor(data, a, today)
    const dayCost = dailyRationCost(data, ration)
    const milk = data.milk.filter((m) => m.animalId === a.id).sort((x, y) => x.date.localeCompare(y.date))
    const breedings = breedingsOf(data, a.id)
    const health = data.health.filter((h) => h.animalId === a.id).sort((x, y) => y.date.localeCompare(x.date))
    const calves = data.animals.filter((c) => c.motherId === a.id).sort((x, y) => (x.birthDate ?? '').localeCompare(y.birthDate ?? ''))
    const mother = data.animals.find((m) => m.id === a.motherId)
    const txs = data.transactions.filter((t) => t.animalId === a.id)
    const feedCost = feedCostOf(data, a, entryDate(a), a.status === 'active' ? today : a.exitDate ?? today)
    const vetCost = sum(health.map((h) => h.cost ?? 0))
    const breedCost = sum(breedings.map((b) => b.cost ?? 0))
    const milkIncome = sum(milk.map(milkTotal)) * s.milkPrice
    return { weights, g, w, ration, dayCost, milk, breedings, health, calves, mother, txs, feedCost, vetCost, breedCost, milkIncome }
  }, [a, data, today, s.milkPrice])

  if (loading) return <Spinner />
  if (!a || !derived) {
    return (
      <Card>
        <Empty title="Hayvon topilmadi" action={<Button onClick={() => nav('/hayvonlar')}>Hayvonlar ro‘yxatiga</Button>} />
      </Card>
    )
  }

  const { weights, g, w, ration, dayCost, milk, breedings, health, calves, mother, feedCost, vetCost, breedCost, milkIncome } = derived
  const female = a.sex === 'F' && a.type !== 'calf'
  const isBull = a.type === 'bull'
  const rs = reproStatus(data, a)
  const h = HEALTH_LABEL[a.health]
  const fc = isBull ? bullForecast(data, a) : null

  async function changePhoto(f?: File) {
    if (!f || !a) return
    setUploading(true)
    try {
      await save('animals', { ...a, photo: await compressImage(f) })
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Rasm yuklanmadi', 'danger')
    } finally {
      setUploading(false)
    }
  }

  const tabs: { value: Tab; label: string }[] = [
    { value: 'main', label: 'Umumiy' },
    { value: 'weight', label: 'Vazn' },
    ...(a.type === 'cow' || milk.length ? [{ value: 'milk' as Tab, label: 'Sut' }] : []),
    ...(female ? [{ value: 'breeding' as Tab, label: 'Urug‘lantirish' }] : []),
    { value: 'health', label: 'Sog‘liq' },
    { value: 'feed', label: 'Ozuqa' },
    ...(sees('transactions') ? [{ value: 'money' as Tab, label: 'Moliya' }] : []),
    ...(calves.length || mother || a.type === 'calf' ? [{ value: 'family' as Tab, label: 'Avlod' }] : []),
  ]

  const milk30 = cowMilkAvg(data, a.id, 30)
  const milk7 = cowMilkAvg(data, a.id, 7)
  const lastB = breedings[breedings.length - 1]
  const due = lastB && lastB.result === 'pregnant' && !lastB.calvingDate ? expectedCalving(lastB, s) : undefined
  const lc = lastCalving(data, a.id)

  return (
    <div className="flex flex-col gap-4">
      <button onClick={() => nav(-1)} className="flex w-fit items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink">
        <ArrowLeft size={16} /> Orqaga
      </button>

      <Card pad={false} className="overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-[minmax(260px,360px)_1fr]">
          <div className="relative">
            <AnimalPhoto animal={a} credit className="aspect-[4/3] h-full w-full md:aspect-auto md:min-h-[280px]" />
            <div className="absolute left-3 top-3">
              <EarTag tag={a.tagNo} />
            </div>
            {can('animals') && (
              <>
                <button onClick={() => fileRef.current?.click()} className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-xl bg-white/92 px-3 py-2 text-[12.5px] font-semibold text-gray-900 shadow-lg backdrop-blur">
                  {uploading ? <Loader2 size={15} className="animate-spin" /> : <Camera size={15} />}
                  {a.photo ? 'Rasmni almashtirish' : 'Haqiqiy rasm yuklash'}
                </button>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => changePhoto(e.target.files?.[0]).finally(() => (e.target.value = ''))} />
              </>
            )}
          </div>
          <div className="flex flex-col gap-4 p-4 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-[26px] font-extrabold tracking-tight text-ink">{a.name ?? `${TYPE_LABEL[a.type]} ${a.tagNo}`}</h1>
                <p className="mt-0.5 text-[13.5px] text-muted">
                  {TYPE_LABEL[a.type]} · {a.sex === 'F' ? 'urg‘ochi' : 'erkak'} · {a.breed}
                  {a.color ? ` · ${a.color}` : ''} · {a.group ?? 'guruhsiz'}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {a.status !== 'active' && <Badge tone="muted">{STATUS_LABEL[a.status]} · {fmtDate(a.exitDate)}</Badge>}
                  <Badge tone={h.tone}>{h.label}</Badge>
                  {rs.label !== '—' && <Badge tone={rs.tone}>{rs.label}</Badge>}
                  {a.origin === 'bought' ? <Badge tone="info">Sotib olingan</Badge> : <Badge tone="ok">Fermada tug‘ilgan</Badge>}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {can('weights') && a.status === 'active' && (
                  <Button size="sm" variant="soft" icon={<Scale size={14} />} onClick={() => setModal('weight')}>
                    Vazn
                  </Button>
                )}
                {can('health') && a.status === 'active' && (
                  <Button size="sm" variant="soft" icon={<Syringe size={14} />} onClick={() => setModal('health')}>
                    Davolash
                  </Button>
                )}
                {can('animals') && (
                  <Button size="sm" variant="secondary" icon={<Pencil size={14} />} onClick={() => setModal('edit')}>
                    Tahrirlash
                  </Button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              <MiniStat label="Vazni" value={w ? `${fmtNum(w)} kg` : '—'} />
              <MiniStat label="Kunlik o‘sish" value={g !== undefined ? `${g.toFixed(2).replace('.', ',')} kg` : '—'} tone={g !== undefined && g < 0.5 && (isBull || a.type === 'calf') ? 'warn' : undefined} />
              <MiniStat label="Yoshi" value={ageLabel(a.birthDate)} />
              {a.type === 'cow' && a.lactating ? <MiniStat label="Sut (7 kun o‘rt.)" value={`${milk7.toFixed(1).replace('.', ',')} l/kun`} /> : <MiniStat label="Ozuqa narxi" value={`${fmtNum(dayCost)} so‘m/kun`} />}
            </div>
            {a.status === 'active' && can('animals') && (
              <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                {female && (
                  <Button size="sm" variant="ghost" icon={<Dna size={14} />} onClick={() => setModal('breeding')}>
                    Urug‘lantirish
                  </Button>
                )}
                {due && (
                  <Button size="sm" variant="ghost" icon={<Baby size={14} />} onClick={() => setCalving(lastB)}>
                    Tug‘ishni qayd etish
                  </Button>
                )}
                {a.type === 'calf' && !a.milkFeedingEnd && (
                  <Button size="sm" variant="ghost" onClick={() => save('animals', { ...a, milkFeedingEnd: today, feedStartDate: a.feedStartDate ?? today })}>
                    Sutdan ajratildi
                  </Button>
                )}
                {a.type === 'calf' && (
                  <Button size="sm" variant="ghost" onClick={() => save('animals', { ...a, type: a.sex === 'F' ? 'heifer' : 'bull', group: a.sex === 'F' ? 'G‘unajinlar' : 'Bo‘rdoqi', fatteningStart: a.sex === 'M' ? today : undefined })}>
                    {a.sex === 'F' ? 'G‘unajinga o‘tkazish' : 'Bo‘rdoqiga o‘tkazish'}
                  </Button>
                )}
                {a.type === 'heifer' && (
                  <Button size="sm" variant="ghost" onClick={() => save('animals', { ...a, type: 'cow' })}>
                    Sigirga o‘tkazish
                  </Button>
                )}
                {a.type === 'cow' && (
                  <Button size="sm" variant="ghost" onClick={() => save('animals', { ...a, lactating: !a.lactating, dryOffDate: a.lactating ? today : undefined })}>
                    {a.lactating ? 'Quruq davrga o‘tkazish' : 'Sog‘inga qaytarish'}
                  </Button>
                )}
                <Button size="sm" variant="ghost" icon={<HandCoins size={14} />} onClick={() => setModal('exit')}>
                  Sotish / chiqim
                </Button>
              </div>
            )}
          </div>
        </div>
      </Card>

      {fc && a.status === 'active' && (
        <Card className="border-primary/30 bg-gradient-to-br from-primary-soft/60 to-surface">
          <SectionTitle title="AI taxmin: bo‘rdoqi natijasi" icon={<Icon3D name="robot" size={28} />} />
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
            <MiniStat label={`${s.targetSaleWeight} kg ga yetadi`} value={fc.daysToTarget === 0 ? 'Yetgan' : fc.targetDate ? `${fmtDateShort(fc.targetDate)} (${fc.daysToTarget} kun)` : '—'} />
            <MiniStat label="Hozirgi bozor qiymati" value={fc.valueNow ? fmtMoney(fc.valueNow) : '—'} />
            <MiniStat label="Jami xarajat" value={fmtMoney(fc.totalCost)} />
            <MiniStat label="Sotuvdagi taxminiy foyda" value={fc.profitAtTarget !== undefined ? fmtMoney(fc.profitAtTarget) : '—'} tone={fc.profitAtTarget !== undefined && fc.profitAtTarget < 0 ? 'danger' : 'ok'} />
          </div>
          <p className="mt-3 text-[12.8px] leading-relaxed text-muted">
            Bo‘rdoqiga kirganda {fmtNum(fc.entryWeight)} kg edi, {fc.days} kunda {fmtNum((fc.weight ?? 0) - (fc.entryWeight ?? 0))} kg qo‘shdi. 1 kg tirik vazn uchun yem xarajati: {fc.feedCostPerKg ? `${fmtNum(fc.feedCostPerKg)} so‘m` : '—'}. Hisob {fmtNum(s.livePricePerKg)} so‘m/kg tirik vazn narxida (Sozlamalarda o‘zgartiriladi).
          </p>
        </Card>
      )}

      <Segmented value={tab} onChange={setTab} options={tabs} />

      {tab === 'main' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <SectionTitle title="Ma’lumotlar" />
            <KV k="Ear-tag" v={a.tagNo} />
            <KV k="Tug‘ilgan sana" v={fmtDate(a.birthDate)} />
            <KV k="Zoti" v={a.breed} />
            <KV k="Guruh / sex" v={a.group ?? '—'} />
            {a.origin === 'bought' ? (
              <>
                <KV k="Sotib olingan" v={fmtDate(a.purchaseDate)} />
                {sees('transactions') && <KV k="Olingan narxi" v={fmtMoney(a.purchasePrice)} />}
                <KV k="Olingandagi vazni" v={a.purchaseWeight ? `${a.purchaseWeight} kg` : '—'} />
                <KV k="Qayerdan" v={a.seller ?? '—'} />
              </>
            ) : (
              <>
                <KV k="Onasi" v={mother ? <Link className="text-primary" to={`/hayvonlar/${mother.id}`}>{animalLabel(mother)}</Link> : '—'} />
                <KV k="Otasi / urug‘" v={a.fatherInfo ?? '—'} />
                <KV k="Tug‘ilgandagi vazni" v={a.birthWeight ? `${a.birthWeight} kg` : '—'} />
              </>
            )}
            {isBull && <KV k="Bo‘rdoqiga kirgan" v={fmtDate(a.fatteningStart ?? entryDate(a))} />}
            {a.type === 'calf' && (
              <>
                <KV k="Sut emish" v={a.milkFeedingEnd ? `${fmtDate(a.birthDate)} – ${fmtDate(a.milkFeedingEnd)} (${daysBetween(a.birthDate ?? a.milkFeedingEnd, a.milkFeedingEnd)} kun)` : `davom etmoqda (${a.birthDate ? daysBetween(a.birthDate, today) : '—'} kun)`} />
                <KV k="Yemga qo‘shilgan" v={fmtDate(a.feedStartDate)} />
              </>
            )}
            {a.status !== 'active' && (
              <>
                <KV k="Chiqim" v={`${STATUS_LABEL[a.status]}, ${fmtDate(a.exitDate)}`} />
                {a.salePrice && sees('transactions') && <KV k="Sotilgan narxi" v={fmtMoney(a.salePrice)} />}
                {a.saleWeight && <KV k="Sotuvdagi vazni" v={`${a.saleWeight} kg`} />}
                {a.buyer && <KV k="Xaridor" v={a.buyer} />}
              </>
            )}
            {a.notes && <p className="mt-3 rounded-xl bg-surface-2 p-3 text-[13px] text-muted">{a.notes}</p>}
          </Card>
          <Card>
            <SectionTitle title="Holat va taxminlar" icon={<Icon3D name="sparkles" size={26} />} />
            {female && (
              <>
                <KV k="Reproduktiv holat" v={rs.label} />
                {due && <KV k="Kutilgan tug‘ish" v={`${fmtDate(due)} (${daysBetween(today, due)} kun)`} />}
                {due && a.lactating && <KV k="Quruq davrga o‘tkazish" v={fmtDate(addDays(due, -s.dryPeriodDays))} />}
                {lastB?.result === 'pending' && <KV k="Bo‘g‘ozlik tekshiruvi" v={fmtDate(addDays(lastB.date, 35))} />}
                {lc && <KV k="Oxirgi tug‘ish" v={`${fmtDate(lc)} (${daysBetween(lc, today)} kun oldin)`} />}
                <KV k="Tug‘ishlar soni" v={breedings.filter((b) => b.calvingDate).length + (calves.length > breedings.filter((b) => b.calvingDate).length ? calves.length - breedings.filter((b) => b.calvingDate).length : 0)} />
              </>
            )}
            {a.type === 'cow' && (
              <>
                <KV k="Sut, 30 kunlik o‘rtacha" v={`${milk30.toFixed(1).replace('.', ',')} l/kun`} />
                <KV k="Sut, keyingi 30 kun (taxmin)" v={`≈ ${fmtNum(milk7 * 30)} l`} />
              </>
            )}
            {a.type === 'calf' && a.birthDate && (
              <>
                <KV k="Sutdan ajratish (tavsiya)" v={fmtDate(addDays(a.birthDate, s.weaningDays))} />
                <KV k="Taxminiy vazn 6 oyligida" v={g && w ? `≈ ${fmtNum(w + g * Math.max(0, 182 - daysBetween(a.birthDate, today)))} kg` : '—'} />
              </>
            )}
            {(isBull || a.type === 'heifer') && g && w && <KV k="Taxminiy vazn 30 kundan keyin" v={`≈ ${fmtNum(w + g * 30)} kg`} />}
            <KV k="Kunlik ozuqa" v={ration ? `${fmtNum(sum(ration.items.map((i) => i.kg)), 1)} kg · ${fmtNum(dayCost)} so‘m` : 'Ratsion belgilanmagan'} />
            <KV k="Oxirgi veterinar ko‘rigi" v={health[0] ? `${fmtDate(health[0].date)} — ${health[0].title}` : '—'} />
          </Card>
        </div>
      )}

      {tab === 'weight' && (
        <Card>
          <SectionTitle
            title="Vazn dinamikasi"
            sub={weights.length ? `${weights.length} ta o‘lchov` : undefined}
            icon={<Icon3D name="scale" size={26} />}
            action={can('weights') && <Button size="sm" icon={<Plus size={14} />} onClick={() => setModal('weight')}>Vazn qo‘shish</Button>}
          />
          {weights.length ? (
            <>
              <AreaSeries data={weights.map((x) => ({ label: fmtDateShort(x.date), kg: x.kg }))} dataKey="kg" name="Vazn" unit="kg" color="var(--chart-1)" />
              <div className="mt-4 overflow-x-auto">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Sana</th>
                      <th className="r">Vazn</th>
                      <th className="r">O‘zgarish</th>
                      <th className="r">Kunlik</th>
                      <th>Izoh</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {[...weights].reverse().map((x, i, arr) => {
                      const prev = arr[i + 1]
                      const dd = prev ? x.kg - prev.kg : undefined
                      const days = prev ? daysBetween(prev.date, x.date) : 0
                      return (
                        <tr key={x.id}>
                          <td>{fmtDate(x.date)}</td>
                          <td className="r font-semibold">{fmtNum(x.kg, 1)} kg</td>
                          <td className={cx('r', dd !== undefined && dd < 0 ? 'text-danger' : 'text-ok')}>{dd !== undefined ? `${dd > 0 ? '+' : ''}${fmtNum(dd, 1)} kg` : '—'}</td>
                          <td className="r">{dd !== undefined && days ? `${(dd / days).toFixed(2).replace('.', ',')} kg` : '—'}</td>
                          <td className="text-muted">{x.note ?? ''}</td>
                          <td className="r">{can('weights') && <ConfirmButton onConfirm={() => remove('weights', x.id)} confirmText="O‘chirish?"><Trash2 size={14} /></ConfirmButton>}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <Empty title="Vazn kiritilmagan" />
          )}
        </Card>
      )}

      {tab === 'milk' && (
        <Card>
          <SectionTitle title="Sut sog‘imi" sub={`30 kun o‘rtacha: ${milk30.toFixed(1).replace('.', ',')} l/kun · jami ${fmtNum(sum(milk.map(milkTotal)))} l`} icon={<Icon3D name="milk" size={26} />} action={can('milk') && <Link to="/sut?kiritish=1"><Button size="sm" icon={<Plus size={14} />}>Sut kiritish</Button></Link>} />
          {milk.length ? (
            <MultiLine
              data={milk.slice(-60).map((m) => ({ label: fmtDateShort(m.date), ertalab: m.morning ?? 0, kechqurun: m.evening ?? 0, jami: milkTotal(m) }))}
              lines={[
                { key: 'jami', name: 'Jami', color: 'var(--chart-3)' },
                { key: 'ertalab', name: 'Ertalab', color: 'var(--chart-1)', dashed: true },
                { key: 'kechqurun', name: 'Kechqurun', color: 'var(--chart-4)', dashed: true },
              ]}
              unit="l"
            />
          ) : (
            <Empty title="Sut yozuvlari yo‘q" />
          )}
        </Card>
      )}

      {tab === 'breeding' && (
        <Card>
          <SectionTitle title="Urug‘lantirish tarixi" icon={<Icon3D name="dna" size={26} />} action={can('breedings') && <Button size="sm" icon={<Plus size={14} />} onClick={() => setModal('breeding')}>Qo‘shish</Button>} />
          {breedings.length ? (
            <div className="flex flex-col gap-3">
              {[...breedings].reverse().map((b, i, arr) => {
                const prevCalving = arr.slice(i + 1).find((x) => x.calvingDate)?.calvingDate ?? (i === arr.length - 1 ? undefined : undefined)
                const calf = data.animals.find((c) => c.id === b.calfId)
                return (
                  <div key={b.id} className="grid grid-cols-1 gap-3 rounded-2xl border border-line bg-surface-2 p-3.5 sm:grid-cols-[1fr_auto]">
                    <div className="flex gap-3">
                      {b.semenPhoto && <img src={b.semenPhoto} alt="Urug‘ kodi" className="h-20 w-20 shrink-0 rounded-xl object-cover" />}
                      <div className="min-w-0 text-[13px]">
                        <div className="flex flex-wrap items-center gap-2">
                          <b className="text-ink">{fmtDate(b.date)}</b>
                          <Badge tone={b.method === 'ai' ? 'info' : 'ok'}>{b.method === 'ai' ? 'Sun’iy' : 'Buqa orqali'}</Badge>
                          <Badge tone={b.calvingDate ? 'ok' : b.result === 'pregnant' ? 'info' : b.result === 'open' ? 'danger' : 'warn'}>
                            {b.calvingDate ? 'Tug‘di' : b.result === 'pregnant' ? 'Bo‘g‘oz' : b.result === 'open' ? 'Natija bermadi' : 'Tekshirilmagan'}
                          </Badge>
                        </div>
                        <p className="mt-1 text-muted">
                          {b.method === 'ai' ? (
                            <>
                              Urug‘ kodi: <span className="font-mono font-semibold text-ink">{b.semenCode ?? '—'}</span> {b.semenBreed && `· ${b.semenBreed}`} {b.technician && `· ${b.technician}`}
                            </>
                          ) : (
                            <>Buqa: {b.bullId ? <Link className="text-primary" to={`/hayvonlar/${b.bullId}`}>{b.bullName ?? 'fermadagi buqa'}</Link> : b.bullName ?? 'tashqi'}</>
                          )}
                        </p>
                        <p className="mt-0.5 text-muted">
                          {b.calvingDate ? (
                            <>Tug‘ish: {fmtDate(b.calvingDate)} {calf && <>· buzoq <Link className="text-primary" to={`/hayvonlar/${calf.id}`}>{calf.tagNo}</Link></>}</>
                          ) : b.result === 'pregnant' ? (
                            <>Kutilgan tug‘ish: {fmtDate(expectedCalving(b, s))}</>
                          ) : (
                            <>Tekshiruv: {fmtDate(b.checkDate ?? addDays(b.date, 35))}</>
                          )}
                          {prevCalving && <> · tug‘ishdan {daysBetween(prevCalving, b.date)} kun o‘tib qochgan</>}
                        </p>
                        {b.notes && <p className="mt-1 text-faint">{b.notes}</p>}
                      </div>
                    </div>
                    {can('breedings') && (
                      <div className="flex items-start gap-1">
                        {b.result === 'pregnant' && !b.calvingDate && can('animals') && (
                          <Button size="sm" variant="soft" onClick={() => setCalving(b)}>
                            Tug‘di
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => { setEditBreeding(b); setModal('breeding') }}>
                          <Pencil size={14} />
                        </Button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          ) : (
            <Empty title="Urug‘lantirish qayd etilmagan" />
          )}
        </Card>
      )}

      {tab === 'health' && (
        <Card>
          <SectionTitle title="Veterinar tarixi" sub={sees('transactions') ? `Jami xarajat: ${fmtMoney(vetCost)}` : undefined} icon={<Icon3D name="stethoscope" size={26} />} action={can('health') && <Button size="sm" icon={<Plus size={14} />} onClick={() => setModal('health')}>Yozuv</Button>} />
          {health.length ? (
            <ol className="relative ml-2 border-l-2 border-line pl-5">
              {health.map((x) => (
                <li key={x.id} className="relative mb-4 last:mb-0">
                  <span className={cx('absolute -left-[27px] top-1 h-3 w-3 rounded-full ring-4 ring-surface', x.type === 'treatment' ? 'bg-danger' : x.type === 'vaccine' ? 'bg-info' : 'bg-ok')} />
                  <div className="flex flex-wrap items-center gap-2">
                    <b className="text-[13.5px] text-ink">{x.title}</b>
                    <Badge tone={x.type === 'treatment' ? 'danger' : x.type === 'vaccine' ? 'info' : 'ok'}>{HEALTH_TYPE_LABEL[x.type]}</Badge>
                    <span className="text-[12px] text-faint">{fmtDate(x.date)}</span>
                  </div>
                  <p className="mt-0.5 text-[13px] text-muted">
                    {[x.drug, x.dose].filter(Boolean).join(' · ')}
                    {x.vetName && ` · ${x.vetName}`}
                    {x.cost && sees('transactions') ? ` · ${fmtMoney(x.cost)}` : ''}
                  </p>
                  {x.nextDate && <p className="text-[12.5px] text-info">Keyingi: {fmtDate(x.nextDate)}</p>}
                  {x.withdrawalUntil && x.withdrawalUntil >= today && <p className="text-[12.5px] font-semibold text-danger">Sut/go‘sht cheklovi: {fmtDate(x.withdrawalUntil)} gacha</p>}
                  {x.notes && <p className="text-[12.5px] text-faint">{x.notes}</p>}
                  {can('health') && (
                    <button className="mt-1 text-[12px] font-semibold text-primary" onClick={() => { setEditHealth(x); setModal('health') }}>
                      Tahrirlash
                    </button>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <Empty title="Yozuv yo‘q" />
          )}
        </Card>
      )}

      {tab === 'feed' && (
        <Card>
          <SectionTitle title="Ratsion" sub={ration ? `${ration.name} · ${fmtDate(ration.startDate)} dan` : undefined} icon={<Icon3D name="hay" size={26} />} action={<Link to="/ratsion" className="text-[12.5px] font-semibold text-primary">Ratsionni o‘zgartirish →</Link>} />
          {ration ? (
            <>
              <div className="-mx-1 overflow-x-auto px-1">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Ozuqa</th>
                    <th className="r">Kuniga</th>
                    <th className="r">Oyiga</th>
                    {sees('transactions') && <th className="r">Kunlik narxi</th>}
                  </tr>
                </thead>
                <tbody>
                  {ration.items.map((it) => {
                    const f = data.feeds.find((x) => x.id === it.feedId)
                    const price = dailyRationCost(data, { ...ration, items: [it] })
                    return (
                      <tr key={it.feedId}>
                        <td className="font-semibold">{f?.name ?? '—'}</td>
                        <td className="r">{fmtNum(it.kg, 2)} kg</td>
                        <td className="r">{fmtKg(it.kg * 30)}</td>
                        {sees('transactions') && <td className="r">{fmtNum(price)} so‘m</td>}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2.5 md:grid-cols-4">
                <MiniStat label="Kuniga jami" value={`${fmtNum(sum(ration.items.map((i) => i.kg)), 1)} kg`} />
                {sees('transactions') && <MiniStat label="Kunlik xarajat" value={`${fmtNum(dayCost)} so‘m`} />}
                {sees('transactions') && <MiniStat label="Oylik xarajat" value={fmtMoney(dayCost * 30)} />}
                {sees('transactions') && <MiniStat label="Fermadagi jami yem xarajati" value={fmtMoney(feedCost)} />}
              </div>
            </>
          ) : (
            <Empty title="Ratsion belgilanmagan" text="Ratsion bo‘limida guruh yoki shu hayvon uchun ratsion tuzing" />
          )}
        </Card>
      )}

      {tab === 'money' && (
        <Card>
          <SectionTitle title="Shu hayvon bo‘yicha moliya" icon={<Icon3D name="coin" size={26} />} />
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
            <Stat label="Sotib olish" value={fmtMoney(a.purchasePrice ?? 0)} />
            <Stat label="Yem xarajati" value={fmtMoney(feedCost)} />
            <Stat label="Veterinar + urug‘" value={fmtMoney(vetCost + breedCost)} />
            {a.type === 'cow' ? <Stat label="Sut daromadi (taxmin)" value={fmtMoney(milkIncome)} tone="ok" /> : <Stat label={a.status === 'active' ? 'Hozirgi qiymati' : 'Sotilgan'} value={fmtMoney(a.status === 'active' ? (w ?? 0) * s.livePricePerKg : a.salePrice)} />}
          </div>
          {(() => {
            const income = a.type === 'cow' ? milkIncome + (a.salePrice ?? 0) : a.status === 'active' ? (w ?? 0) * s.livePricePerKg : a.salePrice ?? 0
            const cost = (a.purchasePrice ?? 0) + feedCost + vetCost + breedCost
            const p = income - cost
            return (
              <p className={cx('mt-4 rounded-2xl p-3.5 text-[14px] font-semibold', p >= 0 ? 'bg-ok-soft text-ok' : 'bg-danger-soft text-danger')}>
                {a.status === 'active' ? 'Hozirgi holatda' : 'Yakuniy'} natija: {fmtMoney(p)} {a.status === 'active' && a.type !== 'cow' ? '(bugun sotilsa)' : ''}
              </p>
            )
          })()}
        </Card>
      )}

      {tab === 'family' && (
        <Card>
          <SectionTitle title="Avlod" icon={<Icon3D name="calf" size={26} />} />
          {mother && (
            <div className="mb-4">
              <p className="mb-1.5 text-[12.5px] font-semibold text-muted">Onasi</p>
              <AnimalMini animal={mother} sub={`${mother.breed} · ${ageLabel(mother.birthDate)}`} />
            </div>
          )}
          {a.fatherInfo && <KV k="Otasi / urug‘" v={a.fatherInfo} />}
          {calves.length > 0 && (
            <>
              <p className="mb-1.5 mt-3 text-[12.5px] font-semibold text-muted">Bolalari ({calves.length})</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {calves.map((c) => (
                  <div key={c.id} className="rounded-2xl border border-line bg-surface-2 p-2.5">
                    <AnimalMini animal={c} sub={`${fmtDate(c.birthDate)} · ${c.sex === 'F' ? 'urg‘ochi' : 'erkak'} · ${fmtNum(currentWeight(data, c))} kg`} />
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      )}

      {can('animals') && (
        <div className="flex justify-end">
          <ConfirmButton
            onConfirm={async () => {
              await remove('animals', a.id)
              nav('/hayvonlar')
            }}
            confirmText="Butunlay o‘chirilsinmi? Yana bosing"
          >
            <Trash2 size={14} /> Hayvonni o‘chirish
          </ConfirmButton>
        </div>
      )}

      <AnimalForm open={modal === 'edit'} onClose={() => setModal(null)} initial={a} />
      <WeightForm open={modal === 'weight'} onClose={() => setModal(null)} animalId={a.id} />
      <HealthForm open={modal === 'health'} onClose={() => { setModal(null); setEditHealth(undefined) }} animalId={a.id} initial={editHealth} />
      <BreedingForm open={modal === 'breeding'} onClose={() => { setModal(null); setEditBreeding(undefined) }} animalId={a.id} initial={editBreeding} />
      <ExitForm open={modal === 'exit'} onClose={() => setModal(null)} animal={a} />
      {calving && <CalvingForm open onClose={() => setCalving(undefined)} breeding={calving} />}
    </div>
  )
}
