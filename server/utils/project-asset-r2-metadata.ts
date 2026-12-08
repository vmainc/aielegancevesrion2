export const PROJECT_ASSET_STORAGE_R2 = 'r2'

export function projectAssetR2KeyFromMetadata (
  metadata: Record<string, unknown> | null | undefined
): string | null {
  if (!metadata || metadata.storage_provider !== PROJECT_ASSET_STORAGE_R2) return null
  const key = metadata.r2_key
  return typeof key === 'string' && key.trim() ? key.trim() : null
}

export function stampProjectAssetR2Metadata (
  metadata: Record<string, unknown> | null | undefined,
  opts: { r2Key: string; contentType: string; bytes: number }
): Record<string, unknown> {
  const base = metadata && typeof metadata === 'object' ? { ...metadata } : {}
  return {
    ...base,
    storage_provider: PROJECT_ASSET_STORAGE_R2,
    r2_key: opts.r2Key,
    mime: opts.contentType,
    size_bytes: opts.bytes
  }
}