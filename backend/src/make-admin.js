// Foydalanish: npm run make-admin -- +998901234567 "UzunParol123" "Ism Familiya"
import 'dotenv/config'
import { migrate, ensureSuperAdmin, pool } from './db.js'

const [phone, password, name] = process.argv.slice(2)
if (!phone || !password) {
  console.error('Foydalanish: npm run make-admin -- <telefon> <parol> [ism]')
  process.exit(1)
}
await migrate()
console.log('✔ Super admin tayyor:', await ensureSuperAdmin(phone, password, name))
await pool.end()
