#!/usr/bin/env node
/**
 * Apply deploy/r2-cors-aifilmstudio.json to the R2 bucket (S3 PutBucketCors).
 * Uses CLOUDFLARE_ACCOUNT_ID, R2_BUCKET_NAME, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY from .env
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PutBucketCorsCommand, S3Client } from '@aws-sdk/client-s3'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')

function loadDotEnv () {
  const envPath = path.join(root, '.env')
  if (!fs.existsSync(envPath)) return
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/)
    if (!m) continue
    let v = m[2].trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1)
    }
    if (process.env[m[1]] === undefined) process.env[m[1]] = v
  }
}

loadDotEnv()

const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim()
const bucket = process.env.R2_BUCKET_NAME?.trim()
const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim()
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim()

for (const [k, v] of Object.entries({
  CLOUDFLARE_ACCOUNT_ID: accountId,
  R2_BUCKET_NAME: bucket,
  R2_ACCESS_KEY_ID: accessKeyId,
  R2_SECRET_ACCESS_KEY: secretAccessKey
})) {
  if (!v) {
    console.error(`Missing ${k} in .env`)
    process.exit(1)
  }
}

const corsPath = path.join(root, 'deploy/r2-cors-aifilmstudio.json')
const rules = JSON.parse(fs.readFileSync(corsPath, 'utf8'))

const client = new S3Client({
  region: 'auto',
  endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId, secretAccessKey }
})

const CORSRules = rules.map((r) => ({
  AllowedOrigins: r.AllowedOrigins,
  AllowedMethods: r.AllowedMethods,
  AllowedHeaders: r.AllowedHeaders,
  ExposeHeaders: r.ExposeHeaders,
  MaxAgeSeconds: r.MaxAgeSeconds
}))

try {
  await client.send(
    new PutBucketCorsCommand({
      Bucket: bucket,
      CORSConfiguration: { CORSRules }
    })
  )
  console.log(`CORS applied to bucket "${bucket}".`)
} catch (e) {
  console.error('Could not set CORS:', e?.name || e)
  console.error(
    'If AccessDenied: create a Cloudflare API token with R2 Admin, run:\n' +
      '  CLOUDFLARE_API_TOKEN=... npx wrangler r2 bucket cors set aifilmstudio --file deploy/r2-cors-aifilmstudio.json -y'
  )
  process.exit(1)
}