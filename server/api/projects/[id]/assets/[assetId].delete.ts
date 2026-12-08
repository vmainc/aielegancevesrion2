import { createError, getRouterParam } from 'h3'
import { requireProjectOwner } from '~/server/utils/bible-project-access'
import { parseProjectAssetMetadata } from '~/server/utils/parse-project-asset-metadata'
import { deleteProjectAssetBlobIfR2 } from '~/server/utils/project-asset-storage'
import { syncProjectToBibleSafe } from '~/server/utils/sync-project-to-bible'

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

  await deleteProjectAssetBlobIfR2(
    parseProjectAssetMetadata((existing as Record<string, unknown>).metadata)
  )
  await pb.collection('project_assets').delete(assetId)
  await syncProjectToBibleSafe({
    pb,
    userId: access.ownerId,
    projectId,
    scopes: ['assets']
  })
  return { ok: true }
})
