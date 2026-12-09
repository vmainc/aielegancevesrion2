import { createError, getRouterParam, readBody } from 'h3'
import { requireProjectOwner } from '~/server/utils/bible-project-access'
import { parseProjectAssetMetadata } from '~/server/utils/parse-project-asset-metadata'
import { pbRecordToProjectAsset } from '~/server/utils/project-asset-map'
import {
  deleteProjectAssetBlobIfR2,
  finalizeProjectAssetDirectR2Upload
} from '~/server/utils/project-asset-storage'
import { projectAssetR2KeyFromMetadata } from '~/server/utils/project-asset-r2-metadata'
import { r2HeadObjectMeta } from '~/server/utils/r2-client'
import { syncProjectToBibleSafe } from '~/server/utils/sync-project-to-bible'

export default defineEventHandler(async (event) => {
  const projectId = getRouterParam(event, 'id')
  if (!projectId) {
    throw createError({ statusCode: 400, message: 'Missing project id' })
  }
  const { pb, access } = await requireProjectOwner(event, projectId)

  const body = await readBody<{ assetId?: string }>(event)
  const assetId = typeof body?.assetId === 'string' ? body.assetId.trim() : ''
  if (!assetId) throw createError({ statusCode: 400, message: 'assetId is required' })

  const existing = (await pb.collection('project_assets').getOne(assetId)) as Record<
    string,
    unknown
  >
  const p = typeof existing.project === 'string' ? existing.project : (existing.project as { id?: string })?.id
  if (p !== projectId) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const metadata = parseProjectAssetMetadata(existing.metadata)
  if (!metadata?.r2_upload_pending) {
    throw createError({ statusCode: 400, message: 'This asset is not awaiting a direct upload.' })
  }

  const r2Key = projectAssetR2KeyFromMetadata(metadata)
  if (!r2Key) {
    throw createError({ statusCode: 400, message: 'Missing R2 key on asset.' })
  }

  const head = await r2HeadObjectMeta(r2Key)
  if (!head.exists) {
    await deleteProjectAssetBlobIfR2(metadata)
    await pb.collection('project_assets').delete(assetId).catch(() => {})
    throw createError({
      statusCode: 400,
      message: 'Upload did not finish in storage. Try again.'
    })
  }

  const contentType =
    (typeof metadata.mime === 'string' && metadata.mime) ||
    head.contentType ||
    'application/octet-stream'
  const bytes = head.contentLength ?? (typeof metadata.size_bytes === 'number' ? metadata.size_bytes : 0)

  const updated = await finalizeProjectAssetDirectR2Upload({
    pb,
    assetId,
    projectId,
    r2Key,
    metadata,
    contentType,
    bytes
  })

  await syncProjectToBibleSafe({
    pb,
    userId: access.ownerId,
    projectId,
    scopes: ['assets']
  })

  return { asset: pbRecordToProjectAsset(updated, pb) }
})