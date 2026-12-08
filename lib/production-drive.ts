import type { ProjectAsset } from '~/types/project-asset'

export const DRIVE_META_FLAG = 'production_drive'
export const DRIVE_FOLDER_KEY = 'folder_path'

export function normalizeDriveFolderPath (raw: string): string {
  return raw
    .replace(/\\/g, '/')
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean)
    .join('/')
}

export function driveFolderOfAsset (metadata: Record<string, unknown> | null): string {
  if (!metadata) return ''
  const fp = metadata[DRIVE_FOLDER_KEY]
  return typeof fp === 'string' ? normalizeDriveFolderPath(fp) : ''
}

export function isProductionDriveAsset (metadata: Record<string, unknown> | null): boolean {
  return metadata?.[DRIVE_META_FLAG] === true
}

export function stampProductionDriveMetadata (
  meta: Record<string, unknown> | null,
  folderPath: string
): Record<string, unknown> {
  return {
    ...(meta || {}),
    [DRIVE_META_FLAG]: true,
    [DRIVE_FOLDER_KEY]: normalizeDriveFolderPath(folderPath)
  }
}

export function assetsInDriveFolder (assets: ProjectAsset[], folderPath: string): ProjectAsset[] {
  const norm = normalizeDriveFolderPath(folderPath)
  return assets.filter((a) => {
    if (!isProductionDriveAsset(a.metadata)) return false
    return driveFolderOfAsset(a.metadata) === norm
  })
}

/** Immediate child folder names under `parentPath` (not nested deeper). */
export function childFolderNames (assets: ProjectAsset[], parentPath: string): string[] {
  const parent = normalizeDriveFolderPath(parentPath)
  const prefix = parent ? `${parent}/` : ''
  const set = new Set<string>()
  for (const a of assets) {
    if (!isProductionDriveAsset(a.metadata)) continue
    const fp = driveFolderOfAsset(a.metadata)
    if (parent) {
      if (!fp.startsWith(prefix)) continue
    }
    const rest = parent ? fp.slice(prefix.length) : fp
    if (!rest) continue
    const seg = rest.split('/')[0]
    if (seg) set.add(seg)
  }
  return [...set].sort((x, y) => x.localeCompare(y))
}

export function driveMimeType (metadata: Record<string, unknown> | null): string {
  const mime = metadata?.mime
  return typeof mime === 'string' && mime.trim() ? mime.trim() : ''
}

export function driveAssetMediaKind (
  metadata: Record<string, unknown> | null,
  title: string
): 'video' | 'image' | 'audio' | 'file' {
  const mime = driveMimeType(metadata).toLowerCase()
  const name = title.toLowerCase()
  if (mime.startsWith('video/') || /\.(mp4|webm|mov)(\?|$)/i.test(name)) return 'video'
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif)(\?|$)/i.test(name)) return 'image'
  if (mime.startsWith('audio/') || /\.(mp3|wav|m4a)(\?|$)/i.test(name)) return 'audio'
  return 'file'
}

export function formatDriveBytes (metadata: Record<string, unknown> | null): string {
  const raw = metadata?.size_bytes
  const n = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(n) || n < 0) return ''
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`
}