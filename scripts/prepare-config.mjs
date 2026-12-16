import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildCapacitorConfig } from '../src/config.mjs'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const mode = process.argv[2] === 'dev' ? 'dev' : 'prod'

let origin
if (mode === 'dev') {
  origin = process.env.ARTHA_MOBILE_DEV_ORIGIN || 'http://10.0.2.2:5173'
} else {
  const prodPath = path.join(rootDir, 'config', 'production.json')
  if (!fs.existsSync(prodPath)) {
    console.error('Missing config/production.json. Copy config/production.example.json to config/production.json and set your hosted HTTPS origin.')
    process.exit(1)
  }
  const parsed = JSON.parse(fs.readFileSync(prodPath, 'utf8'))
  origin = parsed?.origin
}

const config = buildCapacitorConfig(origin, { allowDevHttp: mode === 'dev' })
const outPath = path.join(rootDir, 'capacitor.config.json')
fs.writeFileSync(outPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8')
console.log(`Wrote ${path.relative(rootDir, outPath)} -> ${config.server.url}`)
