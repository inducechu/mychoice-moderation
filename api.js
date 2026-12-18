import http from 'node:http'
import { readFileSync } from 'node:fs'

const config = JSON.parse(readFileSync(new URL('./config.json', import.meta.url), 'utf8'))
export const gateway = new URL(process.env.MYCHOICE_GATEWAY || config.gateway).origin
if (gateway.startsWith('https:') && process.env.HTTPS_PROXY) http.setGlobalProxyFromEnv?.()
const requests = '/api/moderation/v1/requests'
const detail = new RegExp('^' + requests + '/[a-fA-F0-9-]{36}$')

export async function proxy(req, res) {
  const { url, method, headers } = req
  const path = url.split('?')[0]
  const allowed = method === 'GET'
    ? path === '/api/questions/v1/categories' || path === requests || detail.test(path)
    : method === 'POST' && (path === '/api/auth/login' ||
        (path.endsWith('/decision') && detail.test(path.slice(0, -9))))
  if (!allowed) return res.writeHead(404).end()

  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  try {
    const upstream = { Accept: 'application/json', 'ngrok-skip-browser-warning': 'true' }
    if (headers.authorization && path !== '/api/auth/login') upstream.Authorization = headers.authorization
    let body
    if (method === 'POST') {
      if (!headers['content-type']?.startsWith('application/json')) return res.writeHead(415).end()
      upstream['Content-Type'] = 'application/json'
      body = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        body += chunk
        if (body.length > 32768) return res.writeHead(413).end()
      }
    }
    const result = await fetch(gateway + url, {
      method, headers: upstream, body, redirect: 'error', signal: AbortSignal.timeout(15000)
    })
    if (!result.headers.get('content-type')?.includes('json')) {
      return res.writeHead(result.ok ? 502 : result.status).end('{}')
    }
    const data = await result.text()
    res.writeHead(result.status).end(data)
  } catch {
    res.writeHead(502).end('{}')
  }
}
