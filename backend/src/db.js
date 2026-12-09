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
`

export async function migrate() {
  await q(SCHEMA)
}
