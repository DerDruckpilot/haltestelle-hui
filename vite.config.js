import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { defineConfig } from 'vite'

async function filesIn(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const groups = await Promise.all(entries.map(entry => entry.isDirectory()
    ? filesIn(join(directory, entry.name))
    : [join(directory, entry.name)]))
  return groups.flat()
}

const offlineAsset = path => /^(?:art\/(?:panoramen\/|kreisel\/|materialien\/|titelbild\.webp$)|fonts\/[^/]+\.woff2$|icons\/|manifest\.webmanifest$)/.test(path)
const revision = bytes => createHash('sha256').update(bytes).digest('hex')

export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 700 },
  plugins: [{
    name: 'offline-app-shell',
    apply: 'build',
    generateBundle: {
      order: 'post',
      async handler(_options, bundle) {
        const bundled = Object.entries(bundle).map(([file, asset]) =>
          ['./' + file, revision(asset.type === 'chunk' ? asset.code : asset.source)])
        if (!bundled.some(([file]) => file === './index.html')) this.error('The offline manifest needs the final index.html.')
        const files = (await filesIn('public')).filter(file => offlineAsset(file.slice(7))).sort()
        const publicAssets = await Promise.all(files.map(async file => ['./' + file.slice(7), revision(await readFile(file))]))
        const manifest = JSON.stringify(Object.fromEntries([...bundled, ...publicAssets]))
        const template = await readFile('scripts/service-worker.js', 'utf8')
        this.emitFile({ type: 'asset', fileName: 'sw.js', source: template
          .replace('__BUILD_ID__', revision(template + manifest).slice(0, 16))
          .replace('__PRECACHE__', manifest) })
      },
    },
  }],
})
