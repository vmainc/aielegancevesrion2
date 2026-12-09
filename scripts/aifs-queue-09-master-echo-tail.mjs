/**
 * Queue shot 09 only (wrapper).
 * Run: node --experimental-strip-types scripts/aifs-queue-09-master-echo-tail.mjs
 */
import { spawnSync } from 'child_process'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const r = spawnSync(
  process.execPath,
  ['--experimental-strip-types', join(dirname(fileURLToPath(import.meta.url)), 'aifs-setup-echo-generate.mjs')],
  { env: { ...process.env, QUEUE: '09' }, stdio: 'inherit' }
)
process.exit(r.status ?? 1)