import 'dotenv/config'
import { migrate, pool } from './db.js'

await migrate()
console.log('✔ Jadval(lar) tayyor')
await pool.end()
