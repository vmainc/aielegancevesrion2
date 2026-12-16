import { createError, getRouterParam, readMultipartFormData } from 'h3'
import { requireProjectOwner } from '~/server/utils/bible-project-access'
import { formatPocketBaseRecordError, isPocketBaseMissingCollectionError, pocketBaseErrorStatus } from '~/server/utils/pb-missing-collection-error'
import { pbRecordToProjectAsset } from '~/server/utils/project-asset-map'
import { replaceProjectAssetBlob } from '~/server/utils/project-asset-storage'
import { syncProjectToBibleSafe } from '~/server/utils/sync-project-to-bible'

/** Align with `assets/upload.post.ts` / PocketBase `project_assets.file` maxSize */
const MAX_FILE_BYTES = 157_286_400

export default defineEventHandler(async (event) => {
  const projectId = getRouterParam(event, 'id')
  const assetId = getRouterParam(event, 'assetId')
  if (!projectId || !assetId) {
    throw createError({ statusCode: 400, message: 'Missing project or asset id' })
  }
  const { pb, access } = await requireProjectOwner(event, projectId)

  const existing = await pb.collection('project_assets').getOne(assetId)
  const p = typeof existing.project === 'string' ? existing.project : (existing.project as { id?: string })?.id
  if (p !== projectId) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const parts = await readMultipartFormData(event)
  if (!parts?.length) {
    throw createError({ statusCode: 400, message: 'Expected multipart form (file)' })
  }

  let fileBuf: Buffer | null = null
  let filename = 'upload.png'
  let metadataStr = ''

  for (const part of parts) {
    if (!part.name) continue
    if (part.name === 'file' && part.data?.length && part.filename) {
      fileBuf = part.data
      filename = part.filename || filename
    }
    if (part.name === 'metadata' && part.data) {
      metadataStr = part.data.toString('utf8').trim()
    }
  }

  if (!fileBuf?.length) {
    throw createError({ statusCode: 400, message: 'Missing file' })
  }
  if (fileBuf.length > MAX_FILE_BYTES) {
    throw createError({
      statusCode: 413,
      message: `Image or file is too large (max ${Math.round(MAX_FILE_BYTES / 1_048_576)}MB). Use a smaller image or re-export at lower resolution.`
    })
  }

  let metadataPatch: Record<string, unknown> | null = null
  if (metadataStr) {
    try {
      const parsed = JSON.parse(metadataStr) as unknown
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        metadataPatch = parsed as Record<string, unknown>
      }
    } catch {
      throw createError({ statusCode: 400, message: 'metadata must be valid JSON' })
    }
  }

  const safeFilename = filename.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 180) || 'upload.png'

  try {
    const updated = await replaceProjectAssetBlob({
      pb,
      assetId,
      projectId,
      buffer: fileBuf,
      safeFilename,
      existingRecord: existing as Record<string, unknown>,
      metadataPatch
    })
    await syncProjectToBibleSafe({
      pb,
      userId: access.ownerId,
      projectId,
      scopes: ['assets', 'characters']
    })
    return {
      asset: pbRecordToProjectAsset(updated as Record<string, unknown>, pb)
    }
  } catch (e: unknown) {
    if (isPocketBaseMissingCollectionError(e)) {
      throw createError({
        statusCode: 503,
        message:
          'project_assets collection is missing. Run: node scripts/setup-collections.js (adds project_assets).'
      })
    }
    const status = pocketBaseErrorStatus(e)
    const detail = formatPocketBaseRecordError(e)
    if (status === 400 || status === 401 || status === 403 || status === 404 || status === 413) {
      throw createError({ statusCode: status, message: detail || 'Could not replace file' })
    }
    throw createError({
      statusCode: 500,
      message: detail || 'Could not replace file right now. Please try again.'
    })
  }
})