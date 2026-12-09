import { backend, type Session } from './backend'
import { generateDemo } from './seed'
import { COLLECTIONS, type Collection, type FarmData } from './types'

export async function uploadFarmData(token: string, farmId: string, data: FarmData) {
  for (const c of COLLECTIONS as Collection[]) {
    const recs = data[c] as { id: string }[]
    for (let i = 0; i < recs.length; i += 400) await backend.putMany(token, farmId, c, recs.slice(i, i + 400))
  }
}

/** Creates the demo owner, team and two farms (local mode only). */
export async function createDemoWorld(): Promise<void> {
  let owner: Session
  try {
    owner = await backend.register({
      fullName: 'Aziz Karimov',
      phone: '+998901234567',
      password: 'admin123',
      farmName: 'Karimov fermer xo‘jaligi',
      address: 'Samarqand viloyati, Tayloq tumani',
    })
  } catch {
    return
  }
  const farmId = owner.farms[0].farmId
  await backend.updateProfile(owner.token, { fullName: 'Aziz Karimov', profile: { region: 'Samarqand', bio: 'Sut va go‘sht yo‘nalishidagi oilaviy ferma.' } })
  await backend.addMember(owner.token, farmId, {
    fullName: 'Dilshod Normatov',
    phone: '+998907654321',
    password: 'vet123',
    role: 'VETERINAR',
    profile: { specialization: 'Qoramolchilik veterinariyasi, reproduktsiya', experienceYears: 12, region: 'Samarqand, Tayloq', license: 'VET-SAM-0417', bio: 'Sun’iy urug‘lantirish, UTT diagnostika, mastit va tuyoq kasalliklari.' },
  })
  await backend.addMember(owner.token, farmId, { fullName: 'Bekzod Toshmatov', phone: '+998909998877', password: 'xodim123', role: 'XODIM', profile: { specialization: 'Sog‘uvchi, oziqlantirish' } })
  await backend.addMember(owner.token, farmId, { fullName: 'Madina Rahimova', phone: '+998935551122', password: 'buxgalter123', role: 'BUXGALTER', profile: { specialization: 'Buxgalteriya hisobi' } })
  await uploadFarmData(owner.token, farmId, generateDemo(7, 'full'))

  const other = await backend.register({ fullName: 'Rustam Yusupov', phone: '+998911112233', password: 'rustam123', farmName: 'Yusupov chorva', address: 'Samarqand viloyati, Jomboy tumani' })
  const f2 = other.farms[0].farmId
  await backend.addMember(other.token, f2, { fullName: 'Dilshod Normatov', phone: '+998907654321', password: 'vet123', role: 'VETERINAR' })
  await uploadFarmData(other.token, f2, generateDemo(21, 'small'))
}
