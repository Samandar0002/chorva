import 'dotenv/config'
import { createApp } from './app.js'
import { migrate, ensureSuperAdmin } from './db.js'

const port = Number(process.env.PORT) || 4000
await migrate()
if (process.env.SUPER_ADMIN_PHONE && process.env.SUPER_ADMIN_PASSWORD) {
  const phone = await ensureSuperAdmin(process.env.SUPER_ADMIN_PHONE, process.env.SUPER_ADMIN_PASSWORD)
  console.log('✔ Super admin:', phone)
}
createApp().listen(port, () => console.log(`🐄 Chorva API: http://localhost:${port}`))
