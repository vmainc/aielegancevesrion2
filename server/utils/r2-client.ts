import { createError } from 'h3'
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { getR2Config, type R2Config } from '~/server/utils/r2-config'

let cached: { key: string; client: S3Client; cfg: R2Config } | null = null

function cacheKey (cfg: R2Config): string {
  return `${cfg.endpoint}|${cfg.accessKeyId}|${cfg.bucket}`
}

export function getR2Client (runtimeConfig?: Parameters<typeof getR2Config>[0]): {
  client: S3Client
  cfg: R2Config
} {
  const cfg = getR2Config(runtimeConfig)
  if (!cfg) {
    throw createError({
      statusCode: 500,
      message:
        'R2 is not configured. Set CLOUDFLARE_ACCOUNT_ID, R2_BUCKET_NAME, R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY.'
    })
  }
  const key = cacheKey(cfg)
  if (cached?.key === key) return { client: cached.client, cfg: cached.cfg }
  const client = new S3Client({
    region: 'auto',
    endpoint: cfg.endpoint,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey
    }
  })
  cached = { key, client, cfg }
  return { client, cfg }
}

export async function r2PutObject (opts: {
  key: string
  body: Buffer | Uint8Array
  contentType?: string
  runtimeConfig?: Parameters<typeof getR2Config>[0]
}): Promise<{ key: string; bytes: number }> {
  const { client, cfg } = getR2Client(opts.runtimeConfig)
  const body = opts.body
  await client.send(
    new PutObjectCommand({
      Bucket: cfg.bucket,
      Key: opts.key,
      Body: body,
      ContentType: opts.contentType || 'application/octet-stream'
    })
  )
  return { key: opts.key, bytes: body.byteLength }
}

export async function r2GetObjectBuffer (
  key: string,
  runtimeConfig?: Parameters<typeof getR2Config>[0]
): Promise<{ data: Buffer; contentType: string | undefined }> {
  const { client, cfg } = getR2Client(runtimeConfig)
  const out = await client.send(
    new GetObjectCommand({
      Bucket: cfg.bucket,
      Key: key
    })
  )
  if (!out.Body) {
    throw createError({ statusCode: 404, message: 'Object not found in R2.' })
  }
  const bytes = await out.Body.transformToByteArray()
  return {
    data: Buffer.from(bytes),
    contentType: out.ContentType
  }
}

export async function r2HeadObject (
  key: string,
  runtimeConfig?: Parameters<typeof getR2Config>[0]
): Promise<boolean> {
  const meta = await r2HeadObjectMeta(key, runtimeConfig)
  return meta.exists
}

export async function r2HeadObjectMeta (
  key: string,
  runtimeConfig?: Parameters<typeof getR2Config>[0]
): Promise<{
  exists: boolean
  contentLength?: number
  contentType?: string
}> {
  const { client, cfg } = getR2Client(runtimeConfig)
  try {
    const out = await client.send(new HeadObjectCommand({ Bucket: cfg.bucket, Key: key }))
    return {
      exists: true,
      contentLength: out.ContentLength,
      contentType: out.ContentType
    }
  } catch {
    return { exists: false }
  }
}

/** Browser uploads large files straight to R2 (bypasses app server body limits). */
export async function r2PresignedPutUrl (opts: {
  key: string
  contentType: string
  expiresInSeconds?: number
  runtimeConfig?: Parameters<typeof getR2Config>[0]
}): Promise<string> {
  const { client, cfg } = getR2Client(opts.runtimeConfig)
  const command = new PutObjectCommand({
    Bucket: cfg.bucket,
    Key: opts.key,
    ContentType: opts.contentType
  })
  return getSignedUrl(client, command, { expiresIn: opts.expiresInSeconds ?? 3600 })
}

export async function r2DeleteObject (
  key: string,
  runtimeConfig?: Parameters<typeof getR2Config>[0]
): Promise<void> {
  const { client, cfg } = getR2Client(runtimeConfig)
  await client.send(new DeleteObjectCommand({ Bucket: cfg.bucket, Key: key }))
}

/** Stable key layout for project library blobs (metadata still in PocketBase). */
export function projectAssetR2Key (
  projectId: string,
  assetId: string,
  filename: string
): string {
  const safe = filename.replace(/[^\w.\-()+]/g, '_').slice(0, 180) || 'file'
  return `projects/${encodeURIComponent(projectId)}/assets/${encodeURIComponent(assetId)}/${safe}`
}