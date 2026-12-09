import type { AnimalType } from './types'
import { EMBEDDED_PHOTOS } from './embeddedPhotos'

const W = 'https://upload.wikimedia.org/wikipedia/commons/thumb'
const BIG: Record<string, string[]> = {
  cow: [`${W}/0/0c/Cow_female_black_white.jpg/960px-Cow_female_black_white.jpg`, `${W}/6/6a/Holstein_Friesian_UK_Yorkshire_July_2011.jpg/960px-Holstein_Friesian_UK_Yorkshire_July_2011.jpg`],
  brown: [`${W}/f/fb/CH_cow_2.jpg/960px-CH_cow_2.jpg`, `${W}/1/1a/Braunvieh_Kuh_liegend.JPG/960px-Braunvieh_Kuh_liegend.JPG`],
  bull: ['https://upload.wikimedia.org/wikipedia/commons/b/b5/A_Friesian_Bull%2C_Llandeilo_Graban_-_geograph.org.uk_-_579885.jpg', 'https://upload.wikimedia.org/wikipedia/commons/f/f3/Hereford_bull_large.jpg'],
  calf: [`${W}/f/ff/Hereford_Calf_Portrait%2C_SC%2C_Vic%2C_13.10.2007_edit.jpg/960px-Hereford_Calf_Portrait%2C_SC%2C_Vic%2C_13.10.2007_edit.jpg`, `${W}/f/fb/New_born_Frisian_red_white_calf.jpg/960px-New_born_Frisian_red_white_calf.jpg`, `${W}/4/48/A_cute_calf.jpg/960px-A_cute_calf.jpg`],
}

function pick(list: string[], seed: string) {
  let h = 0
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return list[h % list.length]
}

export function samplePhoto(type: AnimalType, breed: string, seed: string): { url: string; fallback: string } {
  const b = breed.toLowerCase()
  if (type === 'calf') return { url: pick(BIG.calf, seed), fallback: EMBEDDED_PHOTOS.calf }
  if (type === 'bull') {
    const url = /golsht|holst|qora/.test(b) ? BIG.bull[0] : BIG.bull[1]
    return { url, fallback: EMBEDDED_PHOTOS.bull }
  }
  if (/shvits|swiss|qo.ng.ir/.test(b)) return { url: pick(BIG.brown, seed), fallback: EMBEDDED_PHOTOS.cow }
  return { url: pick(BIG.cow, seed), fallback: EMBEDDED_PHOTOS.cow }
}

/** Fluent 3D emoji icons (MIT, Microsoft) — realistic coloured icons for sections. */
const FLUENT = 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets'
export const ICON3D = {
  cow: `${FLUENT}/Cow/3D/cow_3d.png`,
  ox: `${FLUENT}/Ox/3D/ox_3d.png`,
  calf: `${FLUENT}/Cow%20face/3D/cow_face_3d.png`,
  milk: `${FLUENT}/Glass%20of%20milk/3D/glass_of_milk_3d.png`,
  hay: `${FLUENT}/Sheaf%20of%20rice/3D/sheaf_of_rice_3d.png`,
  corn: `${FLUENT}/Ear%20of%20corn/3D/ear_of_corn_3d.png`,
  syringe: `${FLUENT}/Syringe/3D/syringe_3d.png`,
  stethoscope: `${FLUENT}/Stethoscope/3D/stethoscope_3d.png`,
  money: `${FLUENT}/Money%20bag/3D/money_bag_3d.png`,
  moneyWings: `${FLUENT}/Money%20with%20wings/3D/money_with_wings_3d.png`,
  chartUp: `${FLUENT}/Chart%20increasing/3D/chart_increasing_3d.png`,
  chartDown: `${FLUENT}/Chart%20decreasing/3D/chart_decreasing_3d.png`,
  bar: `${FLUENT}/Bar%20chart/3D/bar_chart_3d.png`,
  scale: `${FLUENT}/Balance%20scale/3D/balance_scale_3d.png`,
  bottle: `${FLUENT}/Baby%20bottle/3D/baby_bottle_3d.png`,
  dna: `${FLUENT}/Dna/3D/dna_3d.png`,
  calendar: `${FLUENT}/Spiral%20calendar/3D/spiral_calendar_3d.png`,
  bell: `${FLUENT}/Bell/3D/bell_3d.png`,
  robot: `${FLUENT}/Robot/3D/robot_3d.png`,
  sparkles: `${FLUENT}/Sparkles/3D/sparkles_3d.png`,
  house: `${FLUENT}/House%20with%20garden/3D/house_with_garden_3d.png`,
  people: `${FLUENT}/People%20hugging/3D/people_hugging_3d.png`,
  package: `${FLUENT}/Package/3D/package_3d.png`,
  receipt: `${FLUENT}/Receipt/3D/receipt_3d.png`,
  tractor: `${FLUENT}/Tractor/3D/tractor_3d.png`,
  warning: `${FLUENT}/Warning/3D/warning_3d.png`,
  pill: `${FLUENT}/Pill/3D/pill_3d.png`,
  gear: `${FLUENT}/Gear/3D/gear_3d.png`,
  inbox: `${FLUENT}/Inbox%20tray/3D/inbox_tray_3d.png`,
  hourglass: `${FLUENT}/Hourglass%20not%20done/3D/hourglass_not_done_3d.png`,
  seedling: `${FLUENT}/Seedling/3D/seedling_3d.png`,
  bulb: `${FLUENT}/Light%20bulb/3D/light_bulb_3d.png`,
  clipboard: `${FLUENT}/Clipboard/3D/clipboard_3d.png`,
  coin: `${FLUENT}/Coin/3D/coin_3d.png`,
  droplet: `${FLUENT}/Droplet/3D/droplet_3d.png`,
  farmer: `${FLUENT}/Farmer/Default/3D/farmer_3d_default.png`,
  vet: `${FLUENT}/Health%20worker/Default/3D/health_worker_3d_default.png`,
  office: `${FLUENT}/Office%20worker/Default/3D/office_worker_3d_default.png`,
  truck: `${FLUENT}/Delivery%20truck/3D/delivery_truck_3d.png`,
  moon: `${FLUENT}/Crescent%20moon/3D/crescent_moon_3d.png`,
  barn: `${FLUENT}/Hut/3D/hut_3d.png`,
} as const

export type Icon3DName = keyof typeof ICON3D
