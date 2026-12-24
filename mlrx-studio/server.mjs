import http from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, createReadStream, statSync } from 'node:fs'
import { resolve, extname } from 'node:path'
import { randomUUID } from 'node:crypto'
import { types } from './src/data.js'
process.umask(0o077)
const folder = process.env.ORDER_DIR || './orders'
mkdirSync(folder, { recursive: true })
const db = new DatabaseSync(resolve(folder, 'briefs.sqlite'))
db.exec(
  'CREATE TABLE IF NOT EXISTS briefs (id TEXT PRIMARY KEY, created TEXT DEFAULT CURRENT_TIMESTAMP, name TEXT, contact TEXT, brief TEXT, services TEXT)',
)
const store = db.prepare('INSERT INTO briefs(id,name,contact,brief,services) VALUES(?,?,?,?,?)')
const json = (res, code, data) => {
  res.writeHead(code, { 'Content-Type': 'application/json;charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(data))
}
async function order(req, res) {
  if (req.method !== 'POST') return json(res, 405, {})
  if (
    req.headers['sec-fetch-site'] === 'cross-site' ||
    req.headers['content-type']?.split(';')[0] !== 'application/json'
  )
    return json(res, 403, {})
  let input = ''
  req.setEncoding('utf8')
  for await (const part of req) {
    input += part
    if (input.length > 10000) return json(res, 413, {})
  }
  let data
  try {
    data = JSON.parse(input)
  } catch {
    return json(res, 400, {})
  }
  const keys = ['name', 'contact', 'brief']
  if (!keys.every((k) => typeof data?.[k] === 'string') || !Array.isArray(data?.services))
    return json(res, 400, {})
  const [name, contact, brief] = keys.map((k) => data[k].trim())
  const services = [...new Set(data.services)]
  if (
    name.length < 2 ||
    name.length > 90 ||
    contact.length > 160 ||
    !/^(@[a-z0-9_]{5,32}|[^\s@]+@[^\s@]+\.[^\s@]+)$/i.test(contact) ||
    brief.length > 1800 ||
    !services.length ||
    !services.every((x) => types.includes(x))
  )
    return json(res, 422, {})
  const id = randomUUID()
  store.run(id, name, contact, brief, JSON.stringify(services))
  json(res, 201, { id })
}
const prod = process.argv.includes('--dist')
const mime = {
  '.html': 'text/html;charset=utf-8',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
}
const server = http.createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname
    if (path === '/api/orders') return await order(req, res)
    if (!['GET', 'HEAD'].includes(req.method)) return json(res, 405, {})
    if (!prod) return vite.middlewares(req, res)
    const file = resolve('dist', '.' + (path === '/' ? '/index.html' : path))
    if (!file.startsWith(resolve('dist') + '/') || !statSync(file, { throwIfNoEntry: false })?.isFile())
      return json(res, 404, {})
    res.setHeader('content-type', mime[extname(file)] || 'application/octet-stream')
    createReadStream(file).pipe(res)
  } catch (e) {
    console.error(e.message)
    if (!res.headersSent) json(res, 500, {})
  }
})
const vite = prod
  ? null
  : await (
      await import('vite')
    ).createServer({
      server: {
        middlewareMode: true,
        hmr: { server },
        fs: { deny: ['.env', '.env.*', '**/*.{crt,pem,sqlite,sqlite-*}', '**/orders/**', '**/.git/**'] },
      },
    })
server.listen(Number(process.env.PORT || 3000), '0.0.0.0', () =>
  console.log('MLRX ready', server.address().port),
)
