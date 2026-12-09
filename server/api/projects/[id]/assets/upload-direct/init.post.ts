import { createError, getRouterParam, readBody } from 'h3'
import { stampProductionDriveMetadata } from '~/lib/production-drive'
import { requireProjectOwner } from '~/server/utils/bible-project-access'
import {
  createProjectAssetRecordForDirectR2,
  PROJECT_ASSET_DIRECT_UPLOAD_MAX_BYTES
} from '~/server/utils/project-asset-storage'
import { r2PresignedPutUrl } from '~/server/utils/r2-client'
import type { ProjectAssetKind } from '~/types/project-asset'

const KINDS: ProjectAssetKind[] = ['script', 'character', 'storyboard', 'video', 'other']

export default defineEventHandler(async (event) => {
  const projectId = getRouterParam(event, 'id')
  if (!projectId) {
    throw createError({ statusCode: 400, message: 'Missing project id' })
  }
  const { pb, access } = await requireProjectOwner(event, projectId)

  const body = await readBody<{
    filename?: string
    sizeBytes?: number
    contentType?: string
    kind?: string
    title?: string
    notes?: string
    production_drive?: boolean
    folder_path?: string
    metadata?: Record<string, unknown> | null
  }>(event)

  const filename = typeof body?.filename === 'string' ? body.filename.trim() : ''
  if (!filename) throw createError({ statusCode: 400, message: 'filename is required' })

  const sizeBytes = Number(body?.sizeBytes)
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    throw createError({ statusCode: 400, message: 'sizeBytes is required' })
  }
  if (sizeBytes > PROJECT_ASSET_DIRECT_UPLOAD_MAX_BYTES) {
    throw createError({
      statusCode: 413,
      message: `File is too large (max ${Math.round(PROJECT_ASSET_DIRECT_UPLOAD_MAX_BYTES / (1024 ** 3))} GB).`
    })
  }

  const kind =
    typeof body?.kind === 'string' && KINDS.includes(body.kind as ProjectAssetKind)
      ? (body.kind as ProjectAssetKind)
      : null
  if (!kind) {
    throw createError({ statusCode: 400, message: `kind is required (${KINDS.join(', ')})` })
  }

  const title =
    (typeof body?.title === 'string' ? body.title.trim() : '') ||
    filename.replace(/\.[^.]+$/, '').slice(0, 200)
  if (!title) throw createError({ statusCode: 400, message: 'title is required' })

  const notes = typeof body?.notes === 'string' ? body.notes.slice(0, 20_000) : ''

  let metadata: Record<string, unknown> | null = null
  if (body?.metadata && typeof body.metadata === 'object' && !Array.isArray(body.metadata)) {
    metadata = body.metadata
  }
  if (body?.production_drive) {
    const folderPath = typeof body.folder_path === 'string' ? body.folder_path : ''
    metadata = stampProductionDriveMetadata(metadata, folderPath)
  }

  const safeFilename = filename.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 180) || 'upload.bin'
  const contentType =
    (typeof body?.contentType === 'string' && body.contentType.trim()) ||
    (safeFilename.toLowerCase().endsWith('.mp4') ? 'video/mp4' : 'application/octet-stream')

  let created: { record: Record<string, unknown>; r2Key: string; contentType: string }
  try {
    created = await createProjectAssetRecordForDirectR2({
      pb,
      ownerId: access.ownerId,
      projectId,
      kind,
      title,
      notes,
      metadata,
      safeFilename,
      expectedBytes: Math.floor(sizeBytes)
    })
  } catch (e: unknown) {
    if (e && typeof e === 'object' && 'statusCode' in e) throw e
    throw createError({
      statusCode: 500,
      message: e instanceof Error ? e.message : 'Could not start upload.'
    })
  }

  const assetId = String(created.record.id ?? '')
  let uploadUrl: string
  try {
    uploadUrl = await r2PresignedPutUrl({
      key: created.r2Key,
      contentType: created.contentType || contentType
    })
  } catch (e) {
    await pb.collection('project_assets').delete(assetId).catch(() => {})
    throw createError({
      statusCode: 502,
      message: e instanceof Error ? e.message : 'Could not create upload URL.'
    })
  }

  return {
    assetId,
    uploadUrl,
    r2Key: created.r2Key,
    contentType: created.contentType || contentType,
    maxBytes: PROJECT_ASSET_DIRECT_UPLOAD_MAX_BYTES
  }
})