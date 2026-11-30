import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'

const types = {
  '.css': 'text/css', '.html': 'text/html', '.js': 'text/javascript',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2',
}

export async function testServer(root = 'dist', prefix = '/') {
  let release = resolve(root)
  const requests = new Map()
  const server = createServer(async (request, response) => {
    const path = new URL(request.url, 'http://localhost').pathname
    if (!path.startsWith(prefix)) return response.writeHead(404).end()
    const name = path.slice(prefix.length) || 'index.html'
    const file = resolve(release, name)
    if (!file.startsWith(release + sep)) return response.writeHead(404).end()
    requests.set(name, (requests.get(name) ?? 0) + 1)
    try {
      const bytes = await readFile(file)
      response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' })
      response.end(bytes)
    } catch {
      response.writeHead(404).end()
    }
  })
  await new Promise((done, failed) => server.once('error', failed).listen(0, '127.0.0.1', done))
  return {
    url: 'http://127.0.0.1:' + server.address().port + prefix,
    requests,
    use: next => { release = resolve(next) },
    close: () => new Promise(done => server.close(done)),
  }
}
