import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { execFile } from 'node:child_process'
import { proxy, gateway } from './api.js'

const port = 4173
const address = 'http://127.0.0.1:' + port
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript',
  '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2'
}

const app = createServer(async (req, res) => {
  const { host, origin } = req.headers
  if (!['localhost:' + port, '127.0.0.1:' + port].includes(host) || (origin && origin !== 'http://' + host)) {
    return res.writeHead(403).end()
  }
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
  if (req.url.startsWith('/api/')) return proxy(req, res)
  const path = req.url.split('?')[0]
  const file = path === '/' ? '/index.html' : path
  if (!/^\/(assets\/)?[\w.-]+$/.test(file) || !types[extname(file)]) return res.writeHead(404).end()
  try {
    const data = await readFile(new URL('./dist' + file, import.meta.url))
    res.writeHead(200, { 'Content-Type': types[extname(file)] }).end(data)
  } catch {
    res.writeHead(404).end()
  }
})

app.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? 'Порт 4173 уже занят. Проверьте, запущен ли кабинет.' : error.message)
  process.exitCode = 1
})
app.listen(port, '127.0.0.1', () => {
  console.log('MyChoice  ' + address + '\nGateway   ' + gateway)
  if (process.platform === 'win32' && process.argv.includes('--open')) {
    execFile('rundll32.exe', ['url.dll,FileProtocolHandler', address], () => {})
  }
})
