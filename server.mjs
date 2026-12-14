import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const ROOT = path.resolve(import.meta.dirname)
const DIST = path.join(ROOT, 'dist')
const PUBLIC = path.join(ROOT, 'public')
const PORT = Number(process.env.PORT || 8080)
const HOST = process.env.HOST || '0.0.0.0'
const ADMIN_USER = process.env.ADMIN_USER || 'admin'
const ADMIN_PASS = process.env.ADMIN_PASS || 'FamHolding@2026'
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex')
const MAX_BODY = 12 * 1024 * 1024

let lastPublished = new Date().toISOString().slice(0, 19).replace('T', ' ')

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.ico': 'image/x-icon',
}

function sendJson(res, data, status = 200, extraHeaders = {}) {
  const body = JSON.stringify(data)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...extraHeaders,
  })
  res.end(body)
}

function parseCookies(req) {
  const out = {}
  const header = req.headers.cookie || ''
  for (const part of header.split(';')) {
    const idx = part.indexOf('=')
    if (idx > 0) out[part.slice(0, idx).trim()] = part.slice(idx + 1).trim()
  }
  return out
}

function signSession(login) {
  const payload = Buffer.from(JSON.stringify({ login, exp: Date.now() + 8 * 60 * 60 * 1000 })).toString('base64url')
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url')
  return `${payload}.${sig}`
}

function readSession(req) {
  try {
    const token = parseCookies(req).fam_admin
    if (!token) return null
    const [payload, sig] = token.split('.')
    if (!payload || !sig) return null
    const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url')
    const a = Buffer.from(sig)
    const b = Buffer.from(expected)
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (!data.login || data.exp < Date.now()) return null
    return String(data.login)
  } catch {
    return null
  }
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a))
  const bb = Buffer.from(String(b))
  if (ba.length !== bb.length) return false
  return crypto.timingSafeEqual(ba, bb)
}

async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY) {
      const err = new Error('حجم درخواست زیاد است؛ تعداد یا اندازهٔ عکس‌ها را کمتر کن.')
      err.status = 413
      throw err
    }
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

function validateCatalog(catalog, uploads) {
  if (!catalog || !Array.isArray(catalog.vehicles)) throw new Error('ساختار کاتالوگ معتبر نیست.')
  if (catalog.vehicles.length > 300) throw new Error('تعداد خودروها از حد مجاز بیشتر است.')
  const ids = new Set()
  for (const car of catalog.vehicles) {
    if (!car || typeof car.id !== 'string' || !/^[a-z0-9-]{1,70}$/.test(car.id)) {
      throw new Error('شناسهٔ هر خودرو باید لاتین کوچک و یکتا باشد.')
    }
    if (ids.has(car.id)) throw new Error('شناسهٔ خودرو تکراری است.')
    ids.add(car.id)
    if (!car.brand || !String(car.brand).trim()) throw new Error(`برند خودرو ${car.id} را وارد کن.`)
    if (!['inquiry', 'available', 'sold'].includes(car.status)) throw new Error(`وضعیت خودرو ${car.id} معتبر نیست.`)
    if (!Array.isArray(car.images) || !car.images.length) throw new Error(`برای خودرو ${car.id} حداقل یک تصویر لازم است.`)
    if (!Number.isInteger(Number(car.year)) || Number(car.year) < 1900 || Number(car.year) > 2100) {
      throw new Error(`سال ساخت ${car.id} معتبر نیست.`)
    }
  }
  if (catalog.vehicles.filter(c => c.featured).length > 3) {
    throw new Error('حداکثر سه خودرو می‌توانند در Hero ویژه باشند.')
  }
  if (!Array.isArray(uploads) || uploads.length > 30) throw new Error('فهرست تصاویر ارسالی معتبر نیست.')
  const paths = new Set()
  let total = 0
  for (const file of uploads) {
    if (!file || typeof file.path !== 'string' || !/^public\/assets\/[a-z0-9][a-z0-9._-]{0,90}\.webp$/.test(file.path)) {
      throw new Error('نام فایل تصویر نامعتبر است.')
    }
    if (paths.has(file.path)) throw new Error('نام فایل تصویر تکراری است.')
    paths.add(file.path)
    if (typeof file.base64 !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(file.base64)) {
      throw new Error('دادهٔ تصویر معتبر نیست.')
    }
    const buf = Buffer.from(file.base64, 'base64')
    if (buf.length > 3 * 1024 * 1024) throw new Error('حجم هر تصویر باید کمتر از ۳ مگابایت باشد.')
    if (buf.subarray(0, 4).toString('ascii') !== 'RIFF' || buf.subarray(8, 12).toString('ascii') !== 'WEBP') {
      throw new Error('فایل بارگذاری‌شده تصویر WebP معتبر نیست.')
    }
    total += buf.length
  }
  if (total > 8 * 1024 * 1024) throw new Error('حجم کل تصاویر هر انتشار باید کمتر از ۸ مگابایت باشد.')
}

async function handleApi(req, res, pathname) {
  if (pathname === '/api/admin/session' && req.method === 'GET') {
    const login = readSession(req)
    return sendJson(res, { authenticated: !!login, configured: true, mode: 'local', login })
  }

  if (pathname === '/api/admin/login' && req.method === 'POST') {
    try {
      const raw = await readBody(req)
      const { username, password } = JSON.parse(raw || '{}')
      if (!safeEqual(username, ADMIN_USER) || !safeEqual(password, ADMIN_PASS)) {
        return sendJson(res, { error: 'نام کاربری یا رمز عبور اشتباه است.' }, 401)
      }
      const token = signSession(ADMIN_USER)
      const cookie = `fam_admin=${token}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=28800`
      return sendJson(res, { ok: true, login: ADMIN_USER }, 200, { 'Set-Cookie': cookie })
    } catch (err) {
      return sendJson(res, { error: err.message || 'ورود ناموفق بود.' }, err.status || 400)
    }
  }

  if (pathname === '/api/admin/logout' && req.method === 'POST') {
    return sendJson(res, { ok: true }, 200, {
      'Set-Cookie': 'fam_admin=; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=0',
    })
  }

  if (pathname === '/api/admin/catalog' && req.method === 'GET') {
    if (!readSession(req)) return sendJson(res, { error: 'برای انجام این کار ابتدا وارد پنل شو.' }, 401)
    try {
      const catalog = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'catalog.json'), 'utf8'))
      return sendJson(res, { catalog, commit: lastPublished })
    } catch {
      return sendJson(res, { error: 'خواندن کاتالوگ ناموفق بود.' }, 500)
    }
  }

  if (pathname === '/api/admin/publish' && req.method === 'POST') {
    if (!readSession(req)) return sendJson(res, { error: 'برای انجام این کار ابتدا وارد پنل شو.' }, 401)
    try {
      const raw = await readBody(req)
      const payload = JSON.parse(raw || '{}')
      const uploads = payload.uploads || []
      validateCatalog(payload.catalog, uploads)

      for (const file of uploads) {
        const filename = path.basename(file.path)
        const buf = Buffer.from(file.base64, 'base64')
        fs.writeFileSync(path.join(PUBLIC, 'assets', filename), buf)
        fs.writeFileSync(path.join(DIST, 'assets', filename), buf)
      }

      const serialized = JSON.stringify(payload.catalog, null, 2) + '\n'
      fs.writeFileSync(path.join(PUBLIC, 'catalog.json'), serialized, 'utf8')
      fs.writeFileSync(path.join(DIST, 'catalog.json'), serialized, 'utf8')

      // Regenerate static SEO pages in dist/
      await execFileAsync(process.execPath, [path.join(ROOT, 'scripts', 'pages.mjs')], { cwd: ROOT })
      lastPublished = new Date().toISOString().slice(0, 19).replace('T', ' ')
      return sendJson(res, { ok: true, commit: lastPublished })
    } catch (err) {
      return sendJson(res, { error: err.message || 'انتشار ناموفق بود.' }, err.status || 400)
    }
  }

  return sendJson(res, { error: 'مسیر یافت نشد.' }, 404)
}

function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname)
  if (rel === '/admin') {
    res.writeHead(301, { Location: '/admin/' })
    return res.end()
  }
  if (rel.endsWith('/')) rel += 'index.html'
  const filePath = path.resolve(DIST, '.' + rel)
  if (!filePath.startsWith(DIST)) {
    res.writeHead(403)
    return res.end('Forbidden')
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    const fallback = path.join(DIST, 'index.html')
    if (fs.existsSync(fallback)) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' })
      return fs.createReadStream(fallback).pipe(res)
    }
    res.writeHead(404)
    return res.end('Not Found')
  }
  const ext = path.extname(filePath).toLowerCase()
  const mime = MIME[ext] || 'application/octet-stream'
  const cache = ext === '.html' || ext === '.json' ? 'no-cache' : 'public, max-age=31536000, immutable'
  res.writeHead(200, { 'content-type': mime, 'cache-control': cache })
  fs.createReadStream(filePath).pipe(res)
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
  if (url.pathname.startsWith('/api/admin/')) {
    handleApi(req, res, url.pathname)
  } else {
    serveStatic(req, res, url.pathname)
  }
})

server.listen(PORT, HOST, () => {
  console.log(`Fam Holding server running at http://${HOST}:${PORT}`)
  console.log(`Admin panel available at http://${HOST}:${PORT}/admin/`)
})
