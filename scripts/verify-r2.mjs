/**
 * Smoke-test R2 credentials from .env (put + get + delete a tiny object).
 *   node scripts/verify-r2.mjs
 */
import { readFileSync, existsSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client
} from '@aws-sdk/client-s3'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const envPath = join(root, '.env')

function loadEnv () {
  if (!existsSync(envPath)) return
  for (const line of readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^([^#=]+)=(.*)$/)
    if (!m) continue
    const k = m[1].trim()
    const v = m[2].trim().replace(/^["']|["']$/g, '')
    if (!(k in process.env)) process.env[k] = v
  }
}

loadEnv()

const accountId = process.env.CLOUDFLARE_ACCOUNT_ID || ''
const bucket = process.env.R2_BUCKET_NAME || ''
const accessKeyId = process.env.R2_ACCESS_KEY_ID || ''
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY || ''
const endpoint =
  process.env.R2_ENDPOINT || `https://${accountId}.r2.cloudflarestorage.com`

const missing = []
if (!accountId) missing.push('CLOUDFLARE_ACCOUNT_ID')
if (!bucket) missing.push('R2_BUCKET_NAME')
if (!accessKeyId) missing.push('R2_ACCESS_KEY_ID')
if (!secretAccessKey) missing.push('R2_SECRET_ACCESS_KEY')
if (missing.length) {
  console.error(`Missing or empty in ${envPath}:`)
  for (const k of missing) console.error(`  - ${k}`)
  if (missing.includes('R2_SECRET_ACCESS_KEY')) {
    console.error('')
    console.error(
      'R2 → Manage API Tokens → create/roll token → copy the full Secret Access Key (one-time modal) onto R2_SECRET_ACCESS_KEY= in .env'
    )
  }
  process.exit(1)
}

const client = new S3Client({
  region: 'auto',
  endpoint,
  credentials: { accessKeyId, secretAccessKey }
})

const key = `_smoke/${Date.now()}-verify-r2.txt`
const payload = Buffer.from('aifilmstudio-r2-ok')

try {
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: payload,
      ContentType: 'text/plain'
    })
  )
  const got = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }))
  const body = Buffer.from(await got.Body.transformToByteArray())
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))
  if (body.toString() !== payload.toString()) {
    throw new Error('round-trip body mismatch')
  }
  console.log(`OK — R2 bucket "${bucket}" read/write works.`)
} catch (err) {
  console.error('R2 verify failed:', err?.name || err?.Code || 'Error', err?.message || err)
  if (String(err?.message || '').toLowerCase().includes('signature')) {
    console.error('Tip: R2_SECRET_ACCESS_KEY must be the full secret from the token modal (shown once).')
  }
  process.exit(1)
}