export interface R2Config {
  accountId: string
  bucket: string
  accessKeyId: string
  secretAccessKey: string
  endpoint: string
}

function pick (...values: Array<string | undefined>): string {
  for (const v of values) {
    const s = v != null ? String(v).trim() : ''
    if (s) return s
  }
  return ''
}

export function getR2Config (config?: {
  cloudflareAccountId?: string
  r2BucketName?: string
  r2AccessKeyId?: string
  r2SecretAccessKey?: string
  r2Endpoint?: string
}): R2Config | null {
  const accountId = pick(
    config?.cloudflareAccountId,
    process.env.NUXT_CLOUDFLARE_ACCOUNT_ID,
    process.env.CLOUDFLARE_ACCOUNT_ID
  )
  const bucket = pick(
    config?.r2BucketName,
    process.env.NUXT_R2_BUCKET_NAME,
    process.env.R2_BUCKET_NAME
  )
  const accessKeyId = pick(
    config?.r2AccessKeyId,
    process.env.NUXT_R2_ACCESS_KEY_ID,
    process.env.R2_ACCESS_KEY_ID
  )
  const secretAccessKey = pick(
    config?.r2SecretAccessKey,
    process.env.NUXT_R2_SECRET_ACCESS_KEY,
    process.env.R2_SECRET_ACCESS_KEY
  )
  if (!accountId || !bucket || !accessKeyId || !secretAccessKey) return null
  const endpoint =
    pick(config?.r2Endpoint, process.env.R2_ENDPOINT) ||
    `https://${accountId}.r2.cloudflarestorage.com`
  return { accountId, bucket, accessKeyId, secretAccessKey, endpoint }
}

export function isR2Configured (config?: Parameters<typeof getR2Config>[0]): boolean {
  return getR2Config(config) != null
}