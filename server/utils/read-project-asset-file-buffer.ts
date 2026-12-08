import type PocketBase from 'pocketbase'
import { createError } from 'h3'
import { parseProjectAssetMetadata } from '~/server/utils/parse-project-asset-metadata'
import { projectAssetR2KeyFromMetadata } from '~/server/utils/project-asset-r2-metadata'
import { r2GetObjectBuffer } from '~/server/utils/r2-client'

/** Load bytes for a project_assets row (PocketBase file or R2 metadata). */
export async function readProjectAssetFileBuffer (
  pb: PocketBase,
  record: Record<string, unknown>
): Promise<{ data: Buffer; mime: string; filename: string }> {
  const metadata = parseProjectAssetMetadata(record.metadata)
  const r2Key = projectAssetR2KeyFromMetadata(metadata)
  if (r2Key) {
    const { data, contentType } = await r2GetObjectBuffer(r2Key)
    const mime =
      contentType ||
      (typeof metadata?.mime === 'string' ? metadata.mime : '') ||
      'application/octet-stream'
    const filename = r2Key.split('/').pop() || 'asset.bin'
    return { data, mime, filename }
  }

  const file = record.file
  if (typeof file !== 'string' || !file.length) {
    throw createError({ statusCode: 404, message: 'No file on this asset' })
  }
  let fileUrl: string
  try {
    fileUrl = pb.files.getURL(record as never, file)
  } catch {
    throw createError({ statusCode: 404, message: 'Could not resolve file URL' })
  }
  const adminToken = pb.authStore?.token?.trim()
  const res = await fetch(fileUrl, {
    headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {}
  })
  if (!res.ok) {
    throw createError({ statusCode: 502, message: 'Could not read file from storage.' })
  }
  const data = Buffer.from(await res.arrayBuffer())
  const mime =
    (res.headers.get('content-type') || '').split(';')[0]?.trim() ||
    'application/octet-stream'
  return { data, mime, filename: file }
}