import { useEffect, useState } from 'react'
import { Monitor, Moon, Sun, Save, Database } from 'lucide-react'
import { useAuth, useData, useTheme, LOCAL_MODE } from '../context/app'
import { backend } from '../lib/backend'
import { DEFAULT_SETTINGS, type Settings } from '../lib/types'
import { generateDemo } from '../lib/seed'
import { uploadFarmData } from '../lib/demo'
import { Button, Card, Field, Icon3D, Input, NumberInput, PageHeader, SectionTitle, Segmented, toast } from '../components/ui'

export default function SettingsPage() {
  const { pref, setPref } = useTheme()
  const { data, save, can, reload, settings } = useData()
  const { farm, token, role, refresh } = useAuth()
  const [s, setS] = useState<Settings>(settings)
  const [name, setName] = useState(farm?.farmName ?? '')
  const [address, setAddress] = useState(farm?.address ?? '')
  const [busy, setBusy] = useState(false)
  useEffect(() => setS(settings), [settings])
  const num = (k: keyof Settings) => (v: number | '') => setS({ ...s, [k]: v === '' ? (DEFAULT_SETTINGS[k] as number) : v })
  const isAdmin = role === 'ADMIN'

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Sozlamalar" icon={<Icon3D name="gear" size={42} />} />

      <Card>
        <SectionTitle title="Ko‘rinish" sub="Tungi rejim ko‘zni charchatmaydi" icon={<Icon3D name="moon" size={26} />} />
        <Segmented
          value={pref}
          onChange={setPref}
          options={[
            { value: 'light', label: <span className="flex items-center gap-1.5"><Sun size={15} /> Kunduzgi</span> },
            { value: 'dark', label: <span className="flex items-center gap-1.5"><Moon size={15} /> Tungi</span> },
            { value: 'system', label: <span className="flex items-center gap-1.5"><Monitor size={15} /> Tizim bo‘yicha</span> },
          ]}
        />
      </Card>

      {isAdmin && (
        <Card>
          <SectionTitle title="Ferma" icon={<Icon3D name="barn" size={26} />} />
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Field label="Ferma nomi">
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Manzil">
              <Input value={address} onChange={(e) => setAddress(e.target.value)} />
            </Field>
          </div>
          <Button
            className="mt-3"
            variant="secondary"
            onClick={async () => {
              if (!token || !farm) return
              try {
                await backend.updateFarm(token, farm.farmId, name, address || undefined)
                await refresh()
                toast('Saqlandi')
              } catch (e) {
                toast(e instanceof Error ? e.message : 'Xatolik', 'danger')
              }
            }}
          >
            Saqlash
          </Button>
        </Card>
      )}

      <Card>
        <SectionTitle title="Narxlar va me’yorlar" sub="Hisob-kitob va AI taxminlar shularga asoslanadi" icon={<Icon3D name="scale" size={26} />} />
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Sut narxi (so‘m / litr)">
            <NumberInput value={s.milkPrice} onChange={num('milkPrice')} disabled={!can('settings')} />
          </Field>
          <Field label="Tirik vazn narxi (so‘m / kg)" hint="Buqa qiymati va foyda taxmini uchun">
            <NumberInput value={s.livePricePerKg} onChange={num('livePricePerKg')} disabled={!can('settings')} />
          </Field>
          <Field label="Sotuv uchun maqsad vazn (kg)">
            <NumberInput value={s.targetSaleWeight} onChange={num('targetSaleWeight')} disabled={!can('settings')} />
          </Field>
          <Field label="Bo‘g‘ozlik muddati (kun)">
            <NumberInput value={s.gestationDays} onChange={num('gestationDays')} disabled={!can('settings')} />
          </Field>
          <Field label="Quruq davr (kun)">
            <NumberInput value={s.dryPeriodDays} onChange={num('dryPeriodDays')} disabled={!can('settings')} />
          </Field>
          <Field label="Buzoqni sutdan ajratish (kun)">
            <NumberInput value={s.weaningDays} onChange={num('weaningDays')} disabled={!can('settings')} />
          </Field>
        </div>
        {can('settings') && (
          <Button className="mt-4" icon={<Save size={15} />} onClick={() => save('settings', { ...s, id: 'main' })}>
            Saqlash
          </Button>
        )}
      </Card>

      {isAdmin && (
        <Card>
          <SectionTitle title="Namuna ma’lumot" sub="Tizimni o‘rganish uchun shu fermaga demo hayvonlar, yem va moliya qo‘shiladi" icon={<Icon3D name="sparkles" size={26} />} />
          <Button
            variant="secondary"
            icon={<Database size={15} />}
            loading={busy}
            onClick={async () => {
              if (!token || !farm) return
              setBusy(true)
              try {
                await uploadFarmData(token, farm.farmId, generateDemo(Math.floor(Math.random() * 1000), 'full'))
                await reload()
                toast('Namuna ma’lumot qo‘shildi')
              } catch (e) {
                toast(e instanceof Error ? e.message : 'Xatolik', 'danger')
              } finally {
                setBusy(false)
              }
            }}
          >
            Namuna ma’lumot qo‘shish
          </Button>
          <p className="mt-2 text-[12px] text-faint">Hozir fermada {data.animals.length} ta hayvon bor. Namuna qo‘shilsa, ular ustiga qo‘shiladi.</p>
        </Card>
      )}

      {LOCAL_MODE && (
        <Card className="bg-warn-soft/50">
          <p className="text-[13px] text-ink">
            <b>Bepul versiya:</b> ma’lumotlar shu telefon yoki kompyuter brauzerida saqlanadi. Boshqa qurilmaga o‘tishda “Hisobot” bo‘limidan zaxira faylni yuklab, yangi qurilmada tiklang. Jamoa bilan bir bazada ishlash uchun server versiyasi kerak.
          </p>
        </Card>
      )}
    </div>
  )
}
