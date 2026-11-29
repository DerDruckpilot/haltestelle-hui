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

export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 700 },
  plugins: [{
    name: 'offline-app-shell',
    apply: 'build',
    async generateBundle(_options, bundle) {
      const entries = Object.entries(bundle)
      const files = (await filesIn('public')).filter(file => offlineAsset(file.slice(7))).sort()
      const publicAssets = await Promise.all(files.map(async file => [file.slice(7), await readFile(file)]))
      const hash = createHash('sha256')
      const template = await readFile('scripts/service-worker.js', 'utf8')
      hash.update(template)
      for (const [file, asset] of entries) hash.update(file).update(asset.type === 'chunk' ? asset.code : asset.source)
      for (const [file, bytes] of publicAssets) hash.update(file).update(bytes)
      const paths = [...new Set(['./', './index.html', ...entries.map(([file]) => './' + file), ...publicAssets.map(([file]) => './' + file)])]
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: template
        .replace('__BUILD_ID__', hash.digest('hex').slice(0, 16))
        .replace('__PRECACHE__', JSON.stringify(paths)) })
    },
  }],
})
