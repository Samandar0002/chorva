import pg from 'pg'

const url = process.env.DATABASE_URL
if (!url) {
  console.error('DATABASE_URL o‘rnatilmagan. backend/env.example faylini ko‘ring.')
  process.exit(1)
}

const ssl = /sslmode=require|neon\.tech|supabase|render\.com/.test(url) ? { rejectUnauthorized: false } : undefined
export const pool = new pg.Pool({ connectionString: url, ssl, max: 10 })

export const q = (text, params) => pool.query(text, params)

export async function tx(fn) {
  const c = await pool.connect()
  try {
    await c.query('BEGIN')
    const r = await fn(c)
    await c.query('COMMIT')
    return r
  } catch (e) {
    await c.query('ROLLBACK')
    throw e
  } finally {
    c.release()
  }
}

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS v2_users (
  id          TEXT PRIMARY KEY,
  phone       TEXT NOT NULL UNIQUE,
  full_name   TEXT NOT NULL,
  pass_hash   TEXT NOT NULL,
  profile     JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS v2_farms (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  address     TEXT,
  created_by  TEXT REFERENCES v2_users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS v2_members (
  farm_id     TEXT NOT NULL REFERENCES v2_farms(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES v2_users(id) ON DELETE CASCADE,
  role        TEXT NOT NULL CHECK (role IN ('ADMIN','VETERINAR','XODIM','BUXGALTER')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (farm_id, user_id)
);
CREATE TABLE IF NOT EXISTS v2_records (
  farm_id     TEXT NOT NULL REFERENCES v2_farms(id) ON DELETE CASCADE,
  collection  TEXT NOT NULL,
  id          TEXT NOT NULL,
  data        JSONB NOT NULL,
  updated_by  TEXT,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (farm_id, collection, id)
);
CREATE INDEX IF NOT EXISTS v2_records_farm_idx ON v2_records (farm_id, collection);
ALTER TABLE v2_users ADD COLUMN IF NOT EXISTS is_super BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE v2_farms ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE v2_farms ADD COLUMN IF NOT EXISTS note TEXT;
`

export async function migrate() {
  await q(SCHEMA)
}

/**
 * SUPER_ADMIN_PHONE va SUPER_ADMIN_PASSWORD berilsa, shu hisob tizim administratori qilinadi
 * (yo‘q bo‘lsa yaratiladi, bor bo‘lsa paroli yangilanadi).
 */
export async function ensureSuperAdmin(phoneRaw, password, fullName = 'Tizim administratori') {
  const { default: bcrypt } = await import('bcryptjs')
  const { randomUUID } = await import('node:crypto')
  const phone = String(phoneRaw).replace(/[^\d+]/g, '')
  if (phone.length < 9 || String(password).length < 8) throw new Error('Super admin: telefon to‘liq, parol kamida 8 belgi bo‘lsin')
  const hash = await bcrypt.hash(String(password), 10)
  await q(
    `INSERT INTO v2_users (id, phone, full_name, pass_hash, is_super) VALUES ($1,$2,$3,$4,true)
     ON CONFLICT (phone) DO UPDATE SET pass_hash = EXCLUDED.pass_hash, is_super = true`,
    [randomUUID().replace(/-/g, '').slice(0, 20), phone, fullName, hash],
  )
  return phone
}
