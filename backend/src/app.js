import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import compression from 'compression'
import path from 'node:path'
import fs from 'node:fs'
import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { q, tx } from './db.js'
import { ROLES, COLLECTIONS, canRead, canWrite } from './access.js'

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me'
if (!process.env.JWT_SECRET) console.warn('⚠ JWT_SECRET o‘rnatilmagan — faqat sinov uchun.')

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
const fail = (status, msg) => {
  throw new HttpError(status, msg)
}

const uid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 20)
const normPhone = (p) => String(p ?? '').replace(/[^\d+]/g, '')
const str = (v, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const sign = (userId) => jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: '60d' })

const publicUser = (u) => ({ id: u.id, phone: u.phone, fullName: u.full_name, profile: u.profile ?? {} })

async function farmsOf(userId) {
  const { rows } = await q(
    `SELECT m.farm_id, m.role, f.name, f.address FROM v2_members m JOIN v2_farms f ON f.id = m.farm_id
     WHERE m.user_id = $1 ORDER BY m.created_at`,
    [userId],
  )
  return rows.map((r) => ({ farmId: r.farm_id, farmName: r.name, address: r.address ?? undefined, role: r.role }))
}

async function session(u) {
  return { token: sign(u.id), user: publicUser(u), farms: await farmsOf(u.id) }
}

// async handler wrapper (Express 5 already forwards rejections, but keep explicit)
const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)

async function authenticate(req, _res, next) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')
  if (!m) return next(new HttpError(401, 'Qaytadan kiring'))
  try {
    const p = jwt.verify(m[1], JWT_SECRET)
    const { rows } = await q('SELECT * FROM v2_users WHERE id = $1', [p.sub])
    if (!rows[0]) return next(new HttpError(401, 'Qaytadan kiring'))
    req.user = rows[0]
    next()
  } catch {
    next(new HttpError(401, 'Sessiya tugagan, qaytadan kiring'))
  }
}

async function farmRole(req, _res, next) {
  try {
    const { rows } = await q('SELECT role FROM v2_members WHERE farm_id = $1 AND user_id = $2', [req.params.farmId, req.user.id])
    if (!rows[0]) throw new HttpError(403, 'Sizda bu fermaga kirish huquqi yo‘q')
    req.role = rows[0].role
    next()
  } catch (e) {
    next(e)
  }
}
const adminOnly = (msg) => (req, _res, next) => (req.role === 'ADMIN' ? next() : next(new HttpError(403, msg)))

function cleanProfile(p) {
  if (!p || typeof p !== 'object') return {}
  const out = {}
  for (const k of ['specialization', 'region', 'bio', 'license']) if (typeof p[k] === 'string') out[k] = p[k].slice(0, 2000)
  if (typeof p.experienceYears === 'number') out.experienceYears = p.experienceYears
  if (typeof p.photo === 'string' && p.photo.length < 1_500_000) out.photo = p.photo
  return out
}

export function createApp() {
  const app = express()
  app.set('trust proxy', 1)
  app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false, crossOriginResourcePolicy: false }))
  app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()) : true }))
  app.use(compression())
  app.use(express.json({ limit: '12mb' }))

  app.get('/health', (_req, res) => res.json({ ok: true, service: 'chorva-backend', version: 2 }))

  const api = express.Router()

  // ---------------- Auth ----------------
  api.post('/auth/register', h(async (req, res) => {
    const fullName = str(req.body.fullName, 120)
    const farmName = str(req.body.farmName, 120)
    const address = str(req.body.address, 300) || null
    const phone = normPhone(req.body.phone)
    const password = String(req.body.password ?? '')
    if (!fullName) fail(422, 'Ismingizni kiriting')
    if (!farmName) fail(422, 'Ferma nomini kiriting')
    if (phone.length < 9) fail(422, 'Telefon raqamni to‘liq kiriting')
    if (password.length < 6) fail(422, 'Parol kamida 6 belgi bo‘lsin')
    const exists = await q('SELECT 1 FROM v2_users WHERE phone = $1', [phone])
    if (exists.rowCount) fail(409, 'Bu raqam bilan hisob allaqachon bor — Kirish bo‘limidan kiring')
    const u = await tx(async (c) => {
      const id = uid()
      const farmId = uid()
      const { rows } = await c.query(
        'INSERT INTO v2_users (id, phone, full_name, pass_hash) VALUES ($1,$2,$3,$4) RETURNING *',
        [id, phone, fullName, await bcrypt.hash(password, 10)],
      )
      await c.query('INSERT INTO v2_farms (id, name, address, created_by) VALUES ($1,$2,$3,$4)', [farmId, farmName, address, id])
      await c.query("INSERT INTO v2_members (farm_id, user_id, role) VALUES ($1,$2,'ADMIN')", [farmId, id])
      return rows[0]
    })
    res.status(201).json(await session(u))
  }))

  api.post('/auth/login', h(async (req, res) => {
    const phone = normPhone(req.body.phone)
    const { rows } = await q('SELECT * FROM v2_users WHERE phone = $1', [phone])
    const u = rows[0]
    if (!u || !(await bcrypt.compare(String(req.body.password ?? ''), u.pass_hash))) fail(401, 'Telefon raqam yoki parol noto‘g‘ri')
    res.json(await session(u))
  }))

  api.use(authenticate)

  api.get('/auth/me', h(async (req, res) => {
    res.json({ token: req.headers.authorization.slice(7), user: publicUser(req.user), farms: await farmsOf(req.user.id) })
  }))

  api.put('/auth/profile', h(async (req, res) => {
    const fullName = str(req.body.fullName, 120) || req.user.full_name
    const { rows } = await q('UPDATE v2_users SET full_name = $2, profile = $3 WHERE id = $1 RETURNING *', [
      req.user.id, fullName, JSON.stringify(cleanProfile(req.body.profile)),
    ])
    res.json(publicUser(rows[0]))
  }))

  api.put('/auth/password', h(async (req, res) => {
    if (!(await bcrypt.compare(String(req.body.oldPassword ?? ''), req.user.pass_hash))) fail(422, 'Joriy parol noto‘g‘ri')
    const np = String(req.body.newPassword ?? '')
    if (np.length < 6) fail(422, 'Yangi parol kamida 6 belgi bo‘lsin')
    await q('UPDATE v2_users SET pass_hash = $2 WHERE id = $1', [req.user.id, await bcrypt.hash(np, 10)])
    res.status(204).end()
  }))

  // ---------------- Farms ----------------
  api.post('/farms', h(async (req, res) => {
    const name = str(req.body.name, 120)
    if (!name) fail(422, 'Ferma nomini kiriting')
    const address = str(req.body.address, 300) || null
    const id = uid()
    await tx(async (c) => {
      await c.query('INSERT INTO v2_farms (id, name, address, created_by) VALUES ($1,$2,$3,$4)', [id, name, address, req.user.id])
      await c.query("INSERT INTO v2_members (farm_id, user_id, role) VALUES ($1,$2,'ADMIN')", [id, req.user.id])
    })
    res.status(201).json({ farmId: id, farmName: name, address: address ?? undefined, role: 'ADMIN' })
  }))

  const farm = express.Router({ mergeParams: true })
  api.use('/farms/:farmId', farmRole, farm)

  farm.put('/', adminOnly('Faqat ferma egasi o‘zgartira oladi'), h(async (req, res) => {
    const name = str(req.body.name, 120)
    if (!name) fail(422, 'Ferma nomini kiriting')
    await q('UPDATE v2_farms SET name = $2, address = $3 WHERE id = $1', [req.params.farmId, name, str(req.body.address, 300) || null])
    res.status(204).end()
  }))

  // ---------------- Members ----------------
  const memberRow = (r) => ({ userId: r.id, fullName: r.full_name, phone: r.phone, role: r.role, profile: r.profile ?? {} })

  farm.get('/members', h(async (req, res) => {
    const { rows } = await q(
      `SELECT u.id, u.full_name, u.phone, u.profile, m.role FROM v2_members m JOIN v2_users u ON u.id = m.user_id
       WHERE m.farm_id = $1 ORDER BY m.created_at`,
      [req.params.farmId],
    )
    res.json(rows.map(memberRow))
  }))

  farm.post('/members', adminOnly('Faqat ferma egasi xodim qo‘sha oladi'), h(async (req, res) => {
    const phone = normPhone(req.body.phone)
    const role = req.body.role
    if (phone.length < 9) fail(422, 'Telefon raqamni to‘liq kiriting')
    if (!ROLES.includes(role)) fail(422, 'Rol noto‘g‘ri')
    let { rows } = await q('SELECT * FROM v2_users WHERE phone = $1', [phone])
    let u = rows[0]
    if (!u) {
      const fullName = str(req.body.fullName, 120)
      const password = String(req.body.password ?? '')
      if (!fullName) fail(422, 'Ismni kiriting')
      if (password.length < 6) fail(422, 'Parol kamida 6 belgi bo‘lsin')
      ;({ rows } = await q('INSERT INTO v2_users (id, phone, full_name, pass_hash, profile) VALUES ($1,$2,$3,$4,$5) RETURNING *', [
        uid(), phone, fullName, await bcrypt.hash(password, 10), JSON.stringify(cleanProfile(req.body.profile)),
      ]))
      u = rows[0]
    }
    const dup = await q('SELECT 1 FROM v2_members WHERE farm_id = $1 AND user_id = $2', [req.params.farmId, u.id])
    if (dup.rowCount) fail(409, 'Bu odam fermada allaqachon bor')
    await q('INSERT INTO v2_members (farm_id, user_id, role) VALUES ($1,$2,$3)', [req.params.farmId, u.id, role])
    res.status(201).json(memberRow({ ...u, role }))
  }))

  farm.put('/members/:userId', adminOnly('Faqat ferma egasi rolni o‘zgartira oladi'), h(async (req, res) => {
    if (!ROLES.includes(req.body.role)) fail(422, 'Rol noto‘g‘ri')
    if (req.params.userId === req.user.id && req.body.role !== 'ADMIN') fail(422, 'O‘zingizning rolingizni o‘zgartira olmaysiz')
    await q('UPDATE v2_members SET role = $3 WHERE farm_id = $1 AND user_id = $2', [req.params.farmId, req.params.userId, req.body.role])
    res.status(204).end()
  }))

  farm.delete('/members/:userId', adminOnly('Faqat ferma egasi olib tashlay oladi'), h(async (req, res) => {
    if (req.params.userId === req.user.id) fail(422, 'O‘zingizni olib tashlay olmaysiz')
    await q('DELETE FROM v2_members WHERE farm_id = $1 AND user_id = $2', [req.params.farmId, req.params.userId])
    res.status(204).end()
  }))

  // ---------------- Records ----------------
  farm.get('/records', h(async (req, res) => {
    const { rows } = await q('SELECT collection, data FROM v2_records WHERE farm_id = $1', [req.params.farmId])
    const out = Object.fromEntries(COLLECTIONS.filter((c) => canRead(req.role, c)).map((c) => [c, []]))
    for (const r of rows) if (out[r.collection]) out[r.collection].push(r.data)
    res.json(out)
  }))

  const checkCollection = (c) => {
    if (!COLLECTIONS.includes(c)) fail(404, 'Noma’lum bo‘lim')
  }

  farm.put('/records/:collection/:id', h(async (req, res) => {
    const { collection: c, id } = req.params
    checkCollection(c)
    if (!canWrite(req.role, c, id)) fail(403, 'Bu bo‘limga yozish huquqingiz yo‘q')
    const rec = { ...req.body, id }
    await q(
      `INSERT INTO v2_records (farm_id, collection, id, data, updated_by, updated_at) VALUES ($1,$2,$3,$4,$5, now())
       ON CONFLICT (farm_id, collection, id) DO UPDATE SET data = EXCLUDED.data, updated_by = EXCLUDED.updated_by, updated_at = now()`,
      [req.params.farmId, c, id, JSON.stringify(rec), req.user.id],
    )
    res.status(204).end()
  }))

  farm.post('/records/:collection', h(async (req, res) => {
    const { collection: c } = req.params
    checkCollection(c)
    const recs = Array.isArray(req.body.records) ? req.body.records : []
    if (recs.length > 20000) fail(413, 'Juda ko‘p yozuv')
    for (const r of recs) {
      if (!r || typeof r.id !== 'string' || !r.id) fail(422, 'Har bir yozuvda id bo‘lishi kerak')
      if (!canWrite(req.role, c, r.id)) fail(403, 'Bu bo‘limga yozish huquqingiz yo‘q')
    }
    await tx(async (cl) => {
      for (let i = 0; i < recs.length; i += 500) {
        const chunk = recs.slice(i, i + 500)
        const vals = []
        const params = [req.params.farmId, c, req.user.id]
        chunk.forEach((r, j) => {
          params.push(r.id, JSON.stringify(r))
          vals.push(`($1,$2,$${4 + j * 2},$${5 + j * 2},$3,now())`)
        })
        await cl.query(
          `INSERT INTO v2_records (farm_id, collection, id, data, updated_by, updated_at) VALUES ${vals.join(',')}
           ON CONFLICT (farm_id, collection, id) DO UPDATE SET data = EXCLUDED.data, updated_by = EXCLUDED.updated_by, updated_at = now()`,
          params,
        )
      }
    })
    res.status(204).end()
  }))

  farm.delete('/records/:collection/:id', h(async (req, res) => {
    const { collection: c, id } = req.params
    checkCollection(c)
    if (!canWrite(req.role, c, id)) fail(403, 'Bu bo‘limni o‘zgartirish huquqingiz yo‘q')
    await q('DELETE FROM v2_records WHERE farm_id = $1 AND collection = $2 AND id = $3', [req.params.farmId, c, id])
    res.status(204).end()
  }))

  app.use('/api/v2', api)
  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Topilmadi')))

  // ---------------- Frontend (ixtiyoriy) ----------------
  const staticDir = process.env.STATIC_DIR ? path.resolve(process.env.STATIC_DIR) : null
  if (staticDir && fs.existsSync(path.join(staticDir, 'index.html'))) {
    app.use(express.static(staticDir, { maxAge: '7d', index: false }))
    app.get(/.*/, (_req, res) => res.sendFile(path.join(staticDir, 'index.html')))
    console.log('✔ Frontend shu yerdan beriladi:', staticDir)
  }

  // ---------------- Errors ----------------
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message })
    if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Ma’lumot juda katta (rasmni kichikroq qiling)' })
    console.error(err)
    res.status(500).json({ error: 'Serverda xatolik yuz berdi' })
  })

  return app
}
