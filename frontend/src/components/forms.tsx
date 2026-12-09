import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import type { Animal, AnimalType, Breeding, FeedPurchase, FeedAdjust, HealthRec, HealthType, Transaction, WeightRec, Feed, FeedCategory } from '../lib/types'
import { useAuth, useData } from '../context/app'
import { addDays, todayISO, uid, fmtMoney, fmtNum } from '../lib/format'
import { activeAnimals, animalLabel, EXPENSE_CATEGORIES, INCOME_CATEGORIES, TYPE_LABEL, currentWeight, settingsOf } from '../lib/calc'
import { Button, Field, Input, Modal, NumberInput, Select, Textarea, Segmented, toast } from './ui'
import { AnimalSelect, PhotoPicker } from './animals'

type Num = number | ''
const n = (v: Num) => (v === '' ? undefined : v)

function Grid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">{children}</div>
}

function FormModal({ open, onClose, title, onSubmit, busy, children, submitLabel = 'Saqlash', wide }: { open: boolean; onClose: () => void; title: string; onSubmit: () => Promise<void> | void; busy?: boolean; children: ReactNode; submitLabel?: string; wide?: boolean }) {
  const [saving, setSaving] = useState(false)
  const id = useMemo(() => 'f' + Math.random().toString(36).slice(2), [])
  async function submit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await onSubmit()
      onClose()
    } catch {
      /* toast already shown */
    } finally {
      setSaving(false)
    }
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      wide={wide}
      footer={
        <>
          <Button variant="ghost" type="button" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button type="submit" form={id} loading={saving || busy}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form id={id} onSubmit={submit} className="flex flex-col gap-3.5">
        {children}
      </form>
    </Modal>
  )
}

// ---------------------------------------------------------------------------
// Animal
// ---------------------------------------------------------------------------

export function AnimalForm({ open, onClose, initial, presetType, motherId }: { open: boolean; onClose: () => void; initial?: Animal; presetType?: AnimalType; motherId?: string }) {
  const { data, save } = useData()
  const blank = (): Animal => ({
    id: uid(),
    tagNo: '',
    type: presetType ?? 'cow',
    sex: presetType === 'bull' ? 'M' : 'F',
    breed: '',
    status: 'active',
    health: 'healthy',
    origin: presetType === 'bull' ? 'bought' : 'born',
    createdAt: new Date().toISOString(),
    motherId,
    birthDate: motherId ? todayISO() : undefined,
    group: presetType === 'bull' ? 'Bo‘rdoqi' : presetType === 'calf' ? 'Buzoqxona' : undefined,
  })
  const [a, setA] = useState<Animal>(initial ?? blank())
  const [startWeight, setStartWeight] = useState<Num>('')
  useEffect(() => {
    if (open) {
      setA(initial ?? blank())
      setStartWeight('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial])
  const set = <K extends keyof Animal>(k: K, v: Animal[K]) => setA((x) => ({ ...x, [k]: v }))
  const cows = data.animals.filter((x) => x.sex === 'F' && (x.type === 'cow' || x.type === 'heifer'))
  const isNew = !initial

  async function submit() {
    if (!a.tagNo.trim()) {
      toast('Ear-tag raqamini kiriting', 'danger')
      throw new Error('v')
    }
    if (data.animals.some((x) => x.tagNo === a.tagNo.trim() && x.id !== a.id)) {
      toast('Bu ear-tag raqami bilan hayvon bor', 'danger')
      throw new Error('dup')
    }
    const rec: Animal = { ...a, tagNo: a.tagNo.trim(), breed: a.breed.trim() || 'Mahalliy' }
    if (rec.type === 'bull' && rec.group !== 'Naslli buqa' && !rec.fatteningStart) rec.fatteningStart = rec.purchaseDate ?? todayISO()
    await save('animals', rec)
    const w = n(startWeight) ?? (isNew ? rec.purchaseWeight ?? rec.birthWeight : undefined)
    if (isNew && w) await save('weights', { id: uid(), animalId: rec.id, date: rec.purchaseDate ?? rec.birthDate ?? todayISO(), kg: w } as WeightRec, { silent: true })
  }

  return (
    <FormModal open={open} onClose={onClose} title={isNew ? 'Yangi hayvon' : `${animalLabel(initial)} — tahrirlash`} onSubmit={submit} wide>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[220px_1fr]">
        <PhotoPicker value={a.photo} onChange={(v) => set('photo', v)} label="Hayvon rasmi" aspect="aspect-square" />
        <Grid>
          <Field label="Ear-tag (sirg‘a) raqami" required>
            <Input value={a.tagNo} onChange={(e) => set('tagNo', e.target.value)} placeholder="UZ-0001" required />
          </Field>
          <Field label="Laqabi">
            <Input value={a.name ?? ''} onChange={(e) => set('name', e.target.value || undefined)} placeholder="Malla" />
          </Field>
          <Field label="Turi" required>
            <Select
              value={a.type}
              onChange={(e) => {
                const t = e.target.value as AnimalType
                setA((x) => ({ ...x, type: t, sex: t === 'bull' ? 'M' : t === 'cow' || t === 'heifer' ? 'F' : x.sex }))
              }}
            >
              {(['cow', 'heifer', 'bull', 'calf'] as AnimalType[]).map((t) => (
                <option key={t} value={t}>
                  {TYPE_LABEL[t]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Jinsi">
            <Segmented value={a.sex} onChange={(v) => set('sex', v)} options={[{ value: 'F', label: 'Urg‘ochi' }, { value: 'M', label: 'Erkak' }]} />
          </Field>
          <Field label="Zoti" required>
            <Input list="breeds" value={a.breed} onChange={(e) => set('breed', e.target.value)} placeholder="Golshtin, Shvits, Simmental…" />
          </Field>
          <Field label="Rangi / belgisi">
            <Input value={a.color ?? ''} onChange={(e) => set('color', e.target.value || undefined)} placeholder="Qora-ola, peshonasi oq" />
          </Field>
          <Field label="Tug‘ilgan sana">
            <Input type="date" value={a.birthDate ?? ''} onChange={(e) => set('birthDate', e.target.value || undefined)} />
          </Field>
          <Field label="Guruh / sex">
            <Input list="groups" value={a.group ?? ''} onChange={(e) => set('group', e.target.value || undefined)} placeholder="1-sex, Bo‘rdoqi…" />
          </Field>
        </Grid>
      </div>

      <div className="rounded-2xl bg-surface-2 p-3.5">
        <Field label="Qayerdan kelgan">
          <Segmented value={a.origin} onChange={(v) => set('origin', v)} options={[{ value: 'born', label: 'Fermada tug‘ilgan' }, { value: 'bought', label: 'Sotib olingan' }]} />
        </Field>
        {a.origin === 'bought' ? (
          <div className="mt-3 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Olingan sana" required>
              <Input type="date" value={a.purchaseDate ?? ''} onChange={(e) => set('purchaseDate', e.target.value || undefined)} required />
            </Field>
            <Field label="Narxi (so‘m)">
              <NumberInput value={a.purchasePrice} onChange={(v) => set('purchasePrice', n(v))} placeholder="14 000 000" />
            </Field>
            <Field label="Olingandagi vazni (kg)">
              <NumberInput value={a.purchaseWeight} onChange={(v) => set('purchaseWeight', n(v))} placeholder="320" />
            </Field>
            <Field label="Kimdan / bozor">
              <Input value={a.seller ?? ''} onChange={(e) => set('seller', e.target.value || undefined)} placeholder="Jomboy mol bozori" />
            </Field>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <Field label="Onasi">
              <AnimalSelect animals={cows} value={a.motherId} onChange={(v) => set('motherId', v || undefined)} placeholder="Tanlanmagan" />
            </Field>
            <Field label="Otasi / urug‘ kodi">
              <Input value={a.fatherInfo ?? ''} onChange={(e) => set('fatherInfo', e.target.value || undefined)} placeholder="Bahodir yoki HOL-48213" />
            </Field>
            <Field label="Tug‘ilgandagi vazni (kg)">
              <NumberInput value={a.birthWeight} onChange={(v) => set('birthWeight', n(v))} placeholder="35" />
            </Field>
          </div>
        )}
      </div>

      {(a.type === 'bull' || a.type === 'calf' || a.type === 'cow') && (
        <Grid>
          {a.type === 'bull' && (
            <Field label="Maqsadi">
              <Segmented
                value={a.group === 'Naslli buqa' ? 'breed' : 'fat'}
                onChange={(v) => setA((x) => (v === 'breed' ? { ...x, group: 'Naslli buqa', fatteningStart: undefined } : { ...x, group: 'Bo‘rdoqi', fatteningStart: x.fatteningStart ?? x.purchaseDate ?? todayISO() }))}
                options={[{ value: 'fat', label: 'Bo‘rdoqi (go‘shtga)' }, { value: 'breed', label: 'Naslli (qochirish uchun)' }]}
              />
            </Field>
          )}
          {a.type === 'bull' && a.group !== 'Naslli buqa' && (
            <Field label="Bo‘rdoqiga (yemga) kirgan sana">
              <Input type="date" value={a.fatteningStart ?? ''} onChange={(e) => set('fatteningStart', e.target.value || undefined)} />
            </Field>
          )}
          {a.type === 'calf' && (
            <>
              <Field label="Sut emish tugagan sana" hint="Bo‘sh qolsa — hali sut emyapti">
                <Input type="date" value={a.milkFeedingEnd ?? ''} onChange={(e) => set('milkFeedingEnd', e.target.value || undefined)} />
              </Field>
              <Field label="Yemga (kormga) qo‘shilgan sana">
                <Input type="date" value={a.feedStartDate ?? ''} onChange={(e) => set('feedStartDate', e.target.value || undefined)} />
              </Field>
            </>
          )}
          {a.type === 'cow' && (
            <Field label="Hozir sog‘iladimi?">
              <Segmented value={a.lactating ? 'y' : 'n'} onChange={(v) => set('lactating', v === 'y')} options={[{ value: 'y', label: 'Ha, sog‘inda' }, { value: 'n', label: 'Yo‘q' }]} />
            </Field>
          )}
          {isNew && !a.purchaseWeight && !a.birthWeight && (
            <Field label="Hozirgi vazni (kg)">
              <NumberInput value={startWeight} onChange={setStartWeight} placeholder="Ixtiyoriy" />
            </Field>
          )}
        </Grid>
      )}

      <Field label="Sog‘lig‘i">
        <Segmented
          value={a.health}
          onChange={(v) => set('health', v)}
          options={[
            { value: 'healthy', label: 'Sog‘lom' },
            { value: 'observation', label: 'Kuzatuvda' },
            { value: 'treatment', label: 'Davolanmoqda' },
            { value: 'sick', label: 'Kasal' },
          ]}
        />
      </Field>
      <Field label="Izoh">
        <Textarea value={a.notes ?? ''} onChange={(e) => set('notes', e.target.value || undefined)} placeholder="Xususiyatlari, xulq-atvori…" />
      </Field>
      <datalist id="breeds">
        {['Golshtin (qora-ola)', 'Shvits', 'Simmental', 'Santa-Gertruda', 'Qozoq oqbosh', 'Hereford', 'Aberdin-angus', 'Qizil cho‘l', 'Bushuev', 'Mahalliy'].map((b) => (
          <option key={b} value={b} />
        ))}
      </datalist>
      <datalist id="groups">
        {[...new Set(data.animals.map((x) => x.group).filter(Boolean))].map((g) => (
          <option key={g} value={g} />
        ))}
      </datalist>
    </FormModal>
  )
}

// ---------------------------------------------------------------------------
// Sell / exit
// ---------------------------------------------------------------------------

export function ExitForm({ open, onClose, animal }: { open: boolean; onClose: () => void; animal: Animal }) {
  const { data, save } = useData()
  const s = settingsOf(data)
  const w = currentWeight(data, animal)
  const [kind, setKind] = useState<Animal['status']>('sold')
  const [date, setDate] = useState(todayISO())
  const [price, setPrice] = useState<Num>(w ? Math.round((w * s.livePricePerKg) / 100000) * 100000 : '')
  const [weight, setWeight] = useState<Num>(w ?? '')
  const [buyer, setBuyer] = useState('')
  const [note, setNote] = useState('')
  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={`${animalLabel(animal)} — chiqim qilish`}
      submitLabel="Tasdiqlash"
      onSubmit={async () => {
        await save('animals', { ...animal, status: kind, exitDate: date, salePrice: kind === 'dead' ? undefined : n(price), saleWeight: n(weight), buyer: buyer || undefined, exitNote: note || undefined, lactating: false })
        if (n(weight) && kind !== 'dead') await save('weights', { id: uid(), animalId: animal.id, date, kg: n(weight)!, note: 'Sotuvdagi vazn' } as WeightRec, { silent: true })
      }}
    >
      <Segmented value={kind} onChange={setKind} options={[{ value: 'sold', label: 'Tirik sotildi' }, { value: 'slaughtered', label: 'So‘yildi (go‘sht)' }, { value: 'dead', label: 'Nobud bo‘ldi' }]} />
      <Grid>
        <Field label="Sana" required>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        <Field label="Vazni (kg)">
          <NumberInput value={weight} onChange={setWeight} />
        </Field>
        {kind !== 'dead' && (
          <>
            <Field label="Sotilgan narxi (so‘m)" hint={w ? `Taxminiy: ${fmtMoney(w * s.livePricePerKg)} (${fmtNum(s.livePricePerKg)} so‘m/kg)` : undefined} required>
              <NumberInput value={price} onChange={setPrice} required />
            </Field>
            <Field label="Xaridor">
              <Input value={buyer} onChange={(e) => setBuyer(e.target.value)} placeholder="Go‘sht kombinati, qassob…" />
            </Field>
          </>
        )}
      </Grid>
      <Field label="Izoh">
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={kind === 'dead' ? 'Sababi' : ''} />
      </Field>
    </FormModal>
  )
}

// ---------------------------------------------------------------------------
// Weight
// ---------------------------------------------------------------------------

export function WeightForm({ open, onClose, animalId }: { open: boolean; onClose: () => void; animalId?: string }) {
  const { data, save } = useData()
  const [id, setId] = useState(animalId ?? '')
  const [date, setDate] = useState(todayISO())
  const [kg, setKg] = useState<Num>('')
  const [note, setNote] = useState('')
  useEffect(() => {
    if (open) {
      setId(animalId ?? '')
      setKg('')
      setNote('')
    }
  }, [open, animalId])
  const a = data.animals.find((x) => x.id === id)
  const last = a ? currentWeight(data, a) : undefined
  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="Vazn kiritish"
      onSubmit={async () => {
        if (!id || !n(kg)) {
          toast('Hayvon va vaznni kiriting', 'danger')
          throw new Error('v')
        }
        await save('weights', { id: uid(), animalId: id, date, kg: n(kg)!, note: note || undefined })
      }}
    >
      <Field label="Hayvon" required>
        <AnimalSelect animals={activeAnimals(data)} value={id} onChange={setId} required />
      </Field>
      <Grid>
        <Field label="Sana" required>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        <Field label="Vazni (kg)" hint={last ? `Oxirgi: ${fmtNum(last)} kg` : undefined} required>
          <NumberInput value={kg} onChange={setKg} required autoFocus />
        </Field>
      </Grid>
      <Field label="Izoh">
        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Tarozida, lenta bilan…" />
      </Field>
    </FormModal>
  )
}

// ---------------------------------------------------------------------------
// Breeding
// ---------------------------------------------------------------------------

export function BreedingForm({ open, onClose, animalId, initial }: { open: boolean; onClose: () => void; animalId?: string; initial?: Breeding }) {
  const { data, save } = useData()
  const s = settingsOf(data)
  const blank = (): Breeding => ({ id: uid(), animalId: animalId ?? '', date: todayISO(), method: 'ai', result: 'pending' })
  const [b, setB] = useState<Breeding>(initial ?? blank())
  useEffect(() => {
    if (open) setB(initial ?? blank())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial, animalId])
  const set = <K extends keyof Breeding>(k: K, v: Breeding[K]) => setB((x) => ({ ...x, [k]: v }))
  const females = activeAnimals(data).filter((x) => x.sex === 'F' && x.type !== 'calf')
  const bulls = activeAnimals(data).filter((x) => x.type === 'bull')
  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={initial ? 'Urug‘lantirishni tahrirlash' : 'Urug‘lantirish / qochirish'}
      wide
      onSubmit={async () => {
        if (!b.animalId) {
          toast('Sigirni tanlang', 'danger')
          throw new Error('v')
        }
        const rec = { ...b, bullName: b.method === 'natural' ? b.bullName ?? bulls.find((x) => x.id === b.bullId)?.name : undefined }
        await save('breedings', rec)
      }}
    >
      <Grid>
        <Field label="Sigir / g‘unajin" required>
          <AnimalSelect animals={females} value={b.animalId} onChange={(v) => set('animalId', v)} required />
        </Field>
        <Field label="Sana" required>
          <Input type="date" value={b.date} onChange={(e) => set('date', e.target.value)} required />
        </Field>
      </Grid>
      <Field label="Usul">
        <Segmented value={b.method} onChange={(v) => set('method', v)} options={[{ value: 'ai', label: 'Sun’iy urug‘lantirish' }, { value: 'natural', label: 'Buqa orqali (tabiiy)' }]} />
      </Field>
      {b.method === 'ai' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_200px]">
          <Grid>
            <Field label="Urug‘ (sperma) kodi" required>
              <Input value={b.semenCode ?? ''} onChange={(e) => set('semenCode', e.target.value || undefined)} placeholder="HOL-48213" className="font-mono" />
            </Field>
            <Field label="Urug‘ zoti / kelib chiqishi">
              <Input value={b.semenBreed ?? ''} onChange={(e) => set('semenBreed', e.target.value || undefined)} placeholder="Golshtin (Kanada)" />
            </Field>
            <Field label="Texnik (urug‘lantiruvchi)">
              <Input value={b.technician ?? ''} onChange={(e) => set('technician', e.target.value || undefined)} />
            </Field>
            <Field label="Narxi (so‘m)">
              <NumberInput value={b.cost} onChange={(v) => set('cost', n(v))} placeholder="180 000" />
            </Field>
          </Grid>
          <PhotoPicker value={b.semenPhoto} onChange={(v) => set('semenPhoto', v)} label="Urug‘ idishi / kodi rasmi" aspect="aspect-square" />
        </div>
      ) : (
        <Grid>
          <Field label="Buqa (fermadagi)">
            <Select value={b.bullId ?? ''} onChange={(e) => set('bullId', e.target.value || undefined)}>
              <option value="">Tashqi buqa</option>
              {bulls.map((x) => (
                <option key={x.id} value={x.id}>
                  {animalLabel(x)}
                </option>
              ))}
            </Select>
          </Field>
          {!b.bullId && (
            <Field label="Buqa nomi / egasi">
              <Input value={b.bullName ?? ''} onChange={(e) => set('bullName', e.target.value || undefined)} placeholder="Qo‘shnining buqasi" />
            </Field>
          )}
          <Field label="Xarajat (so‘m)">
            <NumberInput value={b.cost} onChange={(v) => set('cost', n(v))} />
          </Field>
        </Grid>
      )}
      <div className="rounded-2xl bg-surface-2 p-3.5">
        <Grid>
          <Field label="Natija">
            <Select value={b.result} onChange={(e) => set('result', e.target.value as Breeding['result'])}>
              <option value="pending">Tekshirilmagan</option>
              <option value="pregnant">Bo‘g‘oz (tasdiqlandi)</option>
              <option value="open">Bo‘sh (natija yo‘q)</option>
            </Select>
          </Field>
          <Field label="Tekshiruv sanasi" hint={`Tavsiya: ${addDays(b.date, 35)} (35-kun)`}>
            <Input type="date" value={b.checkDate ?? ''} onChange={(e) => set('checkDate', e.target.value || undefined)} />
          </Field>
        </Grid>
        <p className="mt-2 text-[12.5px] text-muted">
          Kutilgan tug‘ish: <b className="text-ink">{addDays(b.date, s.gestationDays)}</b> · 21-kun kuyikish nazorati: <b className="text-ink">{addDays(b.date, 21)}</b>
        </p>
      </div>
      <Field label="Izoh">
        <Textarea value={b.notes ?? ''} onChange={(e) => set('notes', e.target.value || undefined)} />
      </Field>
    </FormModal>
  )
}

export function CalvingForm({ open, onClose, breeding }: { open: boolean; onClose: () => void; breeding: Breeding }) {
  const { data, save } = useData()
  const cow = data.animals.find((x) => x.id === breeding.animalId)
  const [date, setDate] = useState(todayISO())
  const [sex, setSex] = useState<'F' | 'M'>('F')
  const [tag, setTag] = useState('')
  const [w, setW] = useState<Num>('')
  const [note, setNote] = useState('')
  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={`${animalLabel(cow)} — tug‘ishni qayd etish`}
      onSubmit={async () => {
        if (!tag.trim()) {
          toast('Buzoqqa ear-tag raqami bering', 'danger')
          throw new Error('v')
        }
        const calf: Animal = {
          id: uid(),
          tagNo: tag.trim(),
          type: 'calf',
          sex,
          breed: cow?.breed ?? 'Mahalliy',
          birthDate: date,
          status: 'active',
          health: 'healthy',
          origin: 'born',
          motherId: breeding.animalId,
          birthWeight: n(w),
          fatherInfo: breeding.method === 'ai' ? `Urug‘ ${breeding.semenCode ?? ''} ${breeding.semenBreed ?? ''}`.trim() : breeding.bullName,
          group: 'Buzoqxona',
          notes: note || undefined,
          createdAt: new Date().toISOString(),
        }
        await save('animals', calf)
        if (n(w)) await save('weights', { id: uid(), animalId: calf.id, date, kg: n(w)! }, { silent: true })
        await save('breedings', { ...breeding, result: 'pregnant', calvingDate: date, calfId: calf.id }, { silent: true })
        if (cow) await save('animals', { ...cow, type: 'cow', lactating: true, dryOffDate: undefined }, { silent: true })
      }}
    >
      <Grid>
        <Field label="Tug‘ilgan sana" required>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        <Field label="Buzoq jinsi">
          <Segmented value={sex} onChange={setSex} options={[{ value: 'F', label: 'Urg‘ochi' }, { value: 'M', label: 'Erkak' }]} />
        </Field>
        <Field label="Buzoq ear-tag raqami" required>
          <Input value={tag} onChange={(e) => setTag(e.target.value)} placeholder="UZ-0810" required />
        </Field>
        <Field label="Tug‘ilgandagi vazni (kg)">
          <NumberInput value={w} onChange={setW} placeholder="35" />
        </Field>
      </Grid>
      <Field label="Izoh">
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Oson tug‘di, yordam kerak bo‘ldi…" />
      </Field>
      <p className="text-[12.5px] text-muted">Sigir avtomatik “sog‘inda” holatiga o‘tadi, buzoq podaga qo‘shiladi.</p>
    </FormModal>
  )
}

// ---------------------------------------------------------------------------
// Health
// ---------------------------------------------------------------------------

export const HEALTH_TYPE_LABEL: Record<HealthType, string> = { vaccine: 'Emlash', treatment: 'Davolash', checkup: 'Ko‘rik', deworm: 'Gijjaga qarshi', other: 'Boshqa' }

export function HealthForm({ open, onClose, animalId, initial }: { open: boolean; onClose: () => void; animalId?: string; initial?: HealthRec }) {
  const { data, save } = useData()
  const { user } = useAuth()
  const blank = (): HealthRec => ({ id: uid(), animalId: animalId ?? '', date: todayISO(), type: 'treatment', title: '', vetId: user?.id, vetName: user?.fullName })
  const [h, setH] = useState<HealthRec>(initial ?? blank())
  const [all, setAll] = useState(false)
  const [setHealth, setSetHealth] = useState<'' | Animal['health']>('')
  useEffect(() => {
    if (open) {
      setH(initial ?? blank())
      setAll(false)
      setSetHealth('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial, animalId])
  const set = <K extends keyof HealthRec>(k: K, v: HealthRec[K]) => setH((x) => ({ ...x, [k]: v }))
  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={initial ? 'Yozuvni tahrirlash' : 'Veterinar yozuvi'}
      wide
      onSubmit={async () => {
        if (!h.title.trim()) {
          toast('Nomi / tashxisni kiriting', 'danger')
          throw new Error('v')
        }
        if (all && !initial) {
          const targets = activeAnimals(data)
          const per = h.cost ? Math.round(h.cost / targets.length) : undefined
          for (const a of targets) await save('health', { ...h, id: uid(), animalId: a.id, cost: per }, { silent: true })
          toast(`${targets.length} ta hayvonga yozildi`)
          return
        }
        if (!h.animalId) {
          toast('Hayvonni tanlang', 'danger')
          throw new Error('v')
        }
        await save('health', h)
        if (setHealth) {
          const a = data.animals.find((x) => x.id === h.animalId)
          if (a) await save('animals', { ...a, health: setHealth }, { silent: true })
        }
      }}
    >
      {!initial && (
        <Segmented value={all ? 'all' : 'one'} onChange={(v) => setAll(v === 'all')} options={[{ value: 'one', label: 'Bitta hayvon' }, { value: 'all', label: 'Butun poda (emlash)' }]} />
      )}
      <Grid>
        {!all && (
          <Field label="Hayvon" required>
            <AnimalSelect animals={activeAnimals(data)} value={h.animalId} onChange={(v) => set('animalId', v)} />
          </Field>
        )}
        <Field label="Turi">
          <Select value={h.type} onChange={(e) => set('type', e.target.value as HealthType)}>
            {Object.entries(HEALTH_TYPE_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Sana" required>
          <Input type="date" value={h.date} onChange={(e) => set('date', e.target.value)} required />
        </Field>
        <Field label="Tashxis / emlash nomi" required>
          <Input value={h.title} onChange={(e) => set('title', e.target.value)} placeholder="Mastit, oqsil emlash…" list="health-titles" />
        </Field>
        <Field label="Dori / vaksina">
          <Input value={h.drug ?? ''} onChange={(e) => set('drug', e.target.value || undefined)} />
        </Field>
        <Field label="Dozasi">
          <Input value={h.dose ?? ''} onChange={(e) => set('dose', e.target.value || undefined)} placeholder="10 ml m/i, 3 kun" />
        </Field>
        <Field label="Narxi (so‘m)" hint={all ? 'Umumiy summa — hayvonlarga bo‘linadi' : undefined}>
          <NumberInput value={h.cost} onChange={(v) => set('cost', n(v))} />
        </Field>
        <Field label="Keyingi muolaja / emlash sanasi">
          <Input type="date" value={h.nextDate ?? ''} onChange={(e) => set('nextDate', e.target.value || undefined)} />
        </Field>
        <Field label="Sut/go‘sht cheklovi tugashi" hint="Antibiotikdan keyin sut sotilmaydigan muddat">
          <Input type="date" value={h.withdrawalUntil ?? ''} onChange={(e) => set('withdrawalUntil', e.target.value || undefined)} />
        </Field>
        <Field label="Veterinar">
          <Input value={h.vetName ?? ''} onChange={(e) => set('vetName', e.target.value || undefined)} />
        </Field>
      </Grid>
      {!all && !initial && (
        <Field label="Hayvon holatini o‘zgartirish">
          <Segmented
            value={setHealth || 'keep'}
            onChange={(v) => setSetHealth(v === 'keep' ? '' : (v as Animal['health']))}
            options={[
              { value: 'keep', label: 'O‘zgarmasin' },
              { value: 'healthy', label: 'Sog‘lom' },
              { value: 'observation', label: 'Kuzatuvda' },
              { value: 'treatment', label: 'Davolanmoqda' },
              { value: 'sick', label: 'Kasal' },
            ]}
          />
        </Field>
      )}
      <Field label="Izoh">
        <Textarea value={h.notes ?? ''} onChange={(e) => set('notes', e.target.value || undefined)} />
      </Field>
      <datalist id="health-titles">
        {['Oqsil (yashchur) emlash', 'Kuydirgi (sibir yarasi) emlash', 'Brutsellyoz tekshiruvi', 'Gijjaga qarshi ishlov', 'Mastit', 'Tuyoq yallig‘lanishi', 'Pnevmoniya', 'Diareya', 'Bo‘g‘ozlik tekshiruvi (UTT)', 'Vitamin in’eksiyasi'].map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
    </FormModal>
  )
}

// ---------------------------------------------------------------------------
// Feed
// ---------------------------------------------------------------------------

export const FEED_CAT_LABEL: Record<FeedCategory, string> = {
  silos: 'Silos',
  somon: 'Somon',
  pichan: 'Pichan (beda)',
  yem: 'Yem',
  kombikorm: 'Kombikorm',
  kepak: 'Kepak',
  shrot: 'Kunjara / shrot',
  mineral: 'Mineral, tuz',
  sut: 'Sut o‘rnini bosuvchi',
  boshqa: 'Boshqa',
}

export function FeedForm({ open, onClose, initial }: { open: boolean; onClose: () => void; initial?: Feed }) {
  const { save } = useData()
  const [f, setF] = useState<Feed>(initial ?? { id: uid(), name: '', category: 'silos', unit: 'kg', minDays: 10 })
  useEffect(() => {
    if (open) setF(initial ?? { id: uid(), name: '', category: 'silos', unit: 'kg', minDays: 10 })
  }, [open, initial])
  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={initial ? 'Yem turini tahrirlash' : 'Yangi yem turi'}
      onSubmit={async () => {
        if (!f.name.trim()) {
          toast('Nomini kiriting', 'danger')
          throw new Error('v')
        }
        await save('feeds', { ...f, name: f.name.trim() })
      }}
    >
      <Field label="Nomi" required>
        <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Makkajo‘xori silosi" required />
      </Field>
      <Grid>
        <Field label="Turkumi">
          <Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as FeedCategory })}>
            {Object.entries(FEED_CAT_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Ogohlantirish (kun)" hint="Shuncha kunga qolganda eslatadi">
          <NumberInput value={f.minDays} onChange={(v) => setF({ ...f, minDays: n(v) })} />
        </Field>
      </Grid>
    </FormModal>
  )
}

export function FeedPurchaseForm({ open, onClose, feedId, initial }: { open: boolean; onClose: () => void; feedId?: string; initial?: FeedPurchase }) {
  const { data, save } = useData()
  const blank = (): FeedPurchase => ({ id: uid(), feedId: feedId ?? data.feeds[0]?.id ?? '', date: todayISO(), qtyKg: 0, pricePerKg: 0 })
  const [p, setP] = useState<FeedPurchase>(initial ?? blank())
  const [total, setTotal] = useState<Num>('')
  useEffect(() => {
    if (open) {
      const x = initial ?? blank()
      setP(x)
      setTotal(x.qtyKg && x.pricePerKg ? Math.round(x.qtyKg * x.pricePerKg) : '')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial, feedId])
  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={initial ? 'Xaridni tahrirlash' : 'Yem-xashak olib kelindi'}
      onSubmit={async () => {
        if (!p.feedId || !p.qtyKg) {
          toast('Yem turi va miqdorini kiriting', 'danger')
          throw new Error('v')
        }
        await save('feedPurchases', p)
      }}
    >
      {!data.feeds.length && <p className="rounded-xl bg-warn-soft p-3 text-sm text-warn">Avval Ombor bo‘limida yem turini qo‘shing.</p>}
      <Grid>
        <Field label="Yem turi" required>
          <Select value={p.feedId} onChange={(e) => setP({ ...p, feedId: e.target.value })} required>
            <option value="">Tanlang</option>
            {data.feeds.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Sana" required>
          <Input type="date" value={p.date} onChange={(e) => setP({ ...p, date: e.target.value })} required />
        </Field>
        <Field label="Miqdori (kg)" hint="1 tonna = 1000 kg" required>
          <NumberInput
            value={p.qtyKg || ''}
            onChange={(v) => {
              const q = n(v) ?? 0
              setP((x) => ({ ...x, qtyKg: q, pricePerKg: total !== '' && q ? Math.round((total / q) * 100) / 100 : x.pricePerKg }))
            }}
            required
          />
        </Field>
        <Field label="1 kg narxi (so‘m)">
          <NumberInput
            value={p.pricePerKg || ''}
            onChange={(v) => {
              const pr = n(v) ?? 0
              setP((x) => ({ ...x, pricePerKg: pr }))
              setTotal(p.qtyKg ? Math.round(pr * p.qtyKg) : '')
            }}
          />
        </Field>
        <Field label="Jami summa (so‘m)" hint="Kiritsangiz, 1 kg narxi o‘zi hisoblanadi">
          <NumberInput
            value={total}
            onChange={(v) => {
              setTotal(v)
              if (v !== '' && p.qtyKg) setP((x) => ({ ...x, pricePerKg: Math.round((v / x.qtyKg) * 100) / 100 }))
            }}
          />
        </Field>
        <Field label="Yetkazib beruvchi">
          <Input value={p.supplier ?? ''} onChange={(e) => setP({ ...p, supplier: e.target.value || undefined })} />
        </Field>
      </Grid>
      <p className="text-[12.5px] text-muted">Xarid avtomatik “Yem-xashak” xarajati sifatida moliyaga yoziladi.</p>
    </FormModal>
  )
}

export function FeedAdjustForm({ open, onClose, feedId }: { open: boolean; onClose: () => void; feedId?: string }) {
  const { data, save } = useData()
  const [a, setA] = useState<FeedAdjust>({ id: uid(), feedId: feedId ?? '', date: todayISO(), qtyKg: 0, reason: 'Inventarizatsiya' })
  const [sign, setSign] = useState<'-' | '+'>('-')
  useEffect(() => {
    if (open) setA({ id: uid(), feedId: feedId ?? data.feeds[0]?.id ?? '', date: todayISO(), qtyKg: 0, reason: 'Buzildi / chiqindi' })
  }, [open, feedId, data.feeds])
  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="Ombor qoldig‘ini tuzatish"
      onSubmit={async () => {
        if (!a.feedId || !a.qtyKg) {
          toast('Miqdorni kiriting', 'danger')
          throw new Error('v')
        }
        await save('feedAdjusts', { ...a, qtyKg: sign === '-' ? -Math.abs(a.qtyKg) : Math.abs(a.qtyKg) })
      }}
    >
      <Segmented value={sign} onChange={setSign} options={[{ value: '-', label: 'Kamaytirish (chiqim)' }, { value: '+', label: 'Ko‘paytirish' }]} />
      <Grid>
        <Field label="Yem turi">
          <Select value={a.feedId} onChange={(e) => setA({ ...a, feedId: e.target.value })}>
            {data.feeds.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Sana">
          <Input type="date" value={a.date} onChange={(e) => setA({ ...a, date: e.target.value })} />
        </Field>
        <Field label="Miqdori (kg)" required>
          <NumberInput value={a.qtyKg || ''} onChange={(v) => setA({ ...a, qtyKg: n(v) ?? 0 })} required />
        </Field>
        <Field label="Sababi">
          <Input value={a.reason} onChange={(e) => setA({ ...a, reason: e.target.value })} list="adj-reasons" />
        </Field>
      </Grid>
      <datalist id="adj-reasons">
        {['Buzildi / chiqindi', 'Inventarizatsiya', 'Qo‘shnidan qarz', 'O‘zimizda yetishtirildi'].map((r) => (
          <option key={r} value={r} />
        ))}
      </datalist>
    </FormModal>
  )
}

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

export function TxForm({ open, onClose, kind: kind0 = 'expense', initial }: { open: boolean; onClose: () => void; kind?: Transaction['kind']; initial?: Transaction }) {
  const { data, save, settings } = useData()
  const blank = (k: Transaction['kind']): Transaction => ({ id: uid(), date: todayISO(), kind: k, category: k === 'expense' ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0], amount: 0 })
  const [t, setT] = useState<Transaction>(initial ?? blank(kind0))
  useEffect(() => {
    if (open) setT(initial ?? blank(kind0))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial, kind0])
  const cats = t.kind === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES
  const isMilk = t.kind === 'income' && t.category === 'Sut sotish'
  return (
    <FormModal
      open={open}
      onClose={onClose}
      title={initial ? 'Yozuvni tahrirlash' : t.kind === 'expense' ? 'Yangi xarajat' : 'Yangi kirim'}
      onSubmit={async () => {
        if (!t.amount) {
          toast('Summani kiriting', 'danger')
          throw new Error('v')
        }
        await save('transactions', t)
      }}
    >
      {!initial && (
        <Segmented
          value={t.kind}
          onChange={(k) => setT({ ...t, kind: k, category: k === 'expense' ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0] })}
          options={[{ value: 'expense', label: 'Chiqim (xarajat)' }, { value: 'income', label: 'Kirim (daromad)' }]}
        />
      )}
      {t.auto && <p className="rounded-xl bg-info-soft p-3 text-[12.5px] text-info">Bu yozuv avtomatik yaratilgan. Asl yozuvni o‘zgartirsangiz, bu ham yangilanadi.</p>}
      <Grid>
        <Field label="Turkum">
          <Select value={t.category} onChange={(e) => setT({ ...t, category: e.target.value })}>
            {cats.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <Field label="Sana" required>
          <Input type="date" value={t.date} onChange={(e) => setT({ ...t, date: e.target.value })} required />
        </Field>
        {isMilk && (
          <Field label="Litr" hint={`Narx: ${fmtNum(settings.milkPrice)} so‘m/l`}>
            <NumberInput value={t.liters} onChange={(v) => setT({ ...t, liters: n(v), amount: n(v) ? Math.round(n(v)! * settings.milkPrice) : t.amount })} />
          </Field>
        )}
        <Field label="Summa (so‘m)" required>
          <NumberInput value={t.amount || ''} onChange={(v) => setT({ ...t, amount: n(v) ?? 0 })} required />
        </Field>
        <Field label="Hayvon (ixtiyoriy)">
          <AnimalSelect animals={data.animals} value={t.animalId} onChange={(v) => setT({ ...t, animalId: v || undefined })} placeholder="Umumiy" />
        </Field>
      </Grid>
      <Field label="Izoh">
        <Input value={t.note ?? ''} onChange={(e) => setT({ ...t, note: e.target.value || undefined })} />
      </Field>
    </FormModal>
  )
}
