import { createError } from 'h3'
import type PocketBase from 'pocketbase'
import { parseProjectAssetMetadata } from '~/server/utils/parse-project-asset-metadata'
import {
  projectAssetR2KeyFromMetadata,
  stampProjectAssetR2Metadata
} from '~/server/utils/project-asset-r2-metadata'
import { isR2Configured } from '~/server/utils/r2-config'
import { projectAssetR2Key, r2DeleteObject, r2PutObject } from '~/server/utils/r2-client'
import type { ProjectAssetKind } from '~/types/project-asset'

function mimeFromFilename (filename: string): string {
  const lower = filename.toLowerCase()
  if (lower.endsWith('.mp4')) return 'video/mp4'
  if (lower.endsWith('.webm')) return 'video/webm'
  if (lower.endsWith('.mov')) return 'video/quicktime'
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.webp')) return 'image/webp'
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg'
  if (lower.endsWith('.gif')) return 'image/gif'
  if (lower.endsWith('.mp3')) return 'audio/mpeg'
  if (lower.endsWith('.wav')) return 'audio/wav'
  if (lower.endsWith('.pdf')) return 'application/pdf'
  if (lower.endsWith('.txt')) return 'text/plain'
  return 'application/octet-stream'
}

export function useR2ForNewProjectAssets (): boolean {
  return isR2Configured()
}

/** Max single-object size for direct browser → R2 uploads (5 GiB). */
export const PROJECT_ASSET_DIRECT_UPLOAD_MAX_BYTES = 5 * 1024 * 1024 * 1024

export type CreateProjectAssetRecordInput = {
  pb: PocketBase
  ownerId: string
  projectId: string
  kind: ProjectAssetKind
  title: string
  notes: string
  metadata: Record<string, unknown> | null
  safeFilename: string
  expectedBytes: number
}

/** PocketBase row only — blob uploaded separately to R2, then completed via API. */
export async function createProjectAssetRecordForDirectR2 (
  input: CreateProjectAssetRecordInput
): Promise<{ record: Record<string, unknown>; r2Key: string; contentType: string }> {
  if (!useR2ForNewProjectAssets()) {
    throw createError({
      statusCode: 503,
      message: 'Direct upload requires R2. Configure R2 on the server or use smaller files.'
    })
  }
  if (input.expectedBytes > PROJECT_ASSET_DIRECT_UPLOAD_MAX_BYTES) {
    throw createError({
      statusCode: 413,
      message: `File is too large (max ${Math.round(PROJECT_ASSET_DIRECT_UPLOAD_MAX_BYTES / (1024 ** 3))} GB).`
    })
  }

  const contentType = mimeFromFilename(input.safeFilename)

  const formData = new FormData()
  formData.append('owned_by', input.ownerId)
  formData.append('project', input.projectId)
  formData.append('kind', input.kind)
  formData.append('title', input.title.slice(0, 500))
  formData.append('notes', input.notes.slice(0, 20_000))
  formData.append('sort_order', '1')

  const created = (await input.pb.collection('project_assets').create(formData)) as Record<
    string,
    unknown
  >
  const assetId = String(created.id ?? '')
  if (!assetId) {
    throw createError({ statusCode: 500, message: 'Asset record missing id after create.' })
  }

  const r2Key = projectAssetR2Key(input.projectId, assetId, input.safeFilename)
  const pendingMeta = stampProjectAssetR2Metadata(input.metadata, {
    r2Key,
    contentType,
    bytes: input.expectedBytes
  })
  pendingMeta.r2_upload_pending = true

  const record = (await input.pb.collection('project_assets').update(assetId, {
    metadata: pendingMeta
  })) as Record<string, unknown>

  return { record, r2Key, contentType }
}

export async function finalizeProjectAssetDirectR2Upload (input: {
  pb: PocketBase
  assetId: string
  projectId: string
  r2Key: string
  metadata: Record<string, unknown> | null
  contentType: string
  bytes: number
}): Promise<Record<string, unknown>> {
  const nextMeta = stampProjectAssetR2Metadata(input.metadata, {
    r2Key: input.r2Key,
    contentType: input.contentType,
    bytes: input.bytes
  })
  delete nextMeta.r2_upload_pending
  return (await input.pb.collection('project_assets').update(input.assetId, {
    metadata: nextMeta
  })) as Record<string, unknown>
}

export type CreateProjectAssetBlobInput = {
  pb: PocketBase
  ownerId: string
  projectId: string
  kind: ProjectAssetKind
  title: string
  notes: string
  metadata: Record<string, unknown> | null
  buffer: Buffer
  safeFilename: string
}

/** PocketBase row + blob in R2 when configured; otherwise PocketBase file attachment. */
export async function createProjectAssetWithBlob (
  input: CreateProjectAssetBlobInput
): Promise<Record<string, unknown>> {
  const contentType = mimeFromFilename(input.safeFilename)

  const formData = new FormData()
  formData.append('owned_by', input.ownerId)
  formData.append('project', input.projectId)
  formData.append('kind', input.kind)
  formData.append('title', input.title.slice(0, 500))
  formData.append('notes', input.notes.slice(0, 20_000))
  formData.append('sort_order', '1')

  const useR2 = useR2ForNewProjectAssets()

  if (!useR2) {
    const uint8 =
      input.buffer instanceof Uint8Array ? input.buffer : new Uint8Array(input.buffer)
    formData.append('file', new Blob([uint8], { type: contentType }), input.safeFilename)
    if (input.metadata) {
      formData.append('metadata', JSON.stringify(input.metadata))
    }
    return (await input.pb.collection('project_assets').create(formData)) as Record<
      string,
      unknown
    >
  }

  const metaForCreate = stampProjectAssetR2Metadata(input.metadata, {
    r2Key: '',
    contentType,
    bytes: input.buffer.length
  })
  formData.append('metadata', JSON.stringify(metaForCreate))

  let created: Record<string, unknown>
  try {
    created = (await input.pb.collection('project_assets').create(formData)) as Record<
      string,
      unknown
    >
  } catch (e) {
    throw e
  }

  const assetId = String(created.id ?? '')
  if (!assetId) {
    throw createError({ statusCode: 500, message: 'Asset record missing id after create.' })
  }

  const r2Key = projectAssetR2Key(input.projectId, assetId, input.safeFilename)
  try {
    await r2PutObject({
      key: r2Key,
      body: input.buffer,
      contentType
    })
  } catch (e) {
    await input.pb.collection('project_assets').delete(assetId).catch(() => {})
    throw createError({
      statusCode: 502,
      message: e instanceof Error ? e.message : 'Could not save file to object storage.'
    })
  }

  const nextMeta = stampProjectAssetR2Metadata(input.metadata, {
    r2Key,
    contentType,
    bytes: input.buffer.length
  })
  return (await input.pb.collection('project_assets').update(assetId, {
    metadata: nextMeta
  })) as Record<string, unknown>
}

export type ReplaceProjectAssetBlobInput = {
  pb: PocketBase
  assetId: string
  projectId: string
  buffer: Buffer
  safeFilename: string
  existingRecord: Record<string, unknown>
  /** Shallow-merged into existing metadata after blob swap. */
  metadataPatch?: Record<string, unknown> | null
}

/** Swap the bytes for an existing project_assets row (same id — keeps links and metadata keys). */
export async function replaceProjectAssetBlob (
  input: ReplaceProjectAssetBlobInput
): Promise<Record<string, unknown>> {
  const contentType = mimeFromFilename(input.safeFilename)
  const priorMeta = parseProjectAssetMetadata(input.existingRecord.metadata)
  const mergedMeta = {
    ...(priorMeta || {}),
    ...(input.metadataPatch && typeof input.metadataPatch === 'object' ? input.metadataPatch : {})
  }

  const existingR2Key = projectAssetR2KeyFromMetadata(priorMeta)
  const useR2 = Boolean(existingR2Key) || useR2ForNewProjectAssets()

  if (useR2 && existingR2Key) {
    await r2PutObject({
      key: existingR2Key,
      body: input.buffer,
      contentType
    })
    const nextMeta = stampProjectAssetR2Metadata(mergedMeta, {
      r2Key: existingR2Key,
      contentType,
      bytes: input.buffer.length
    })
    delete nextMeta.r2_upload_pending
    return (await input.pb.collection('project_assets').update(input.assetId, {
      metadata: nextMeta
    })) as Record<string, unknown>
  }

  if (useR2) {
    const r2Key = projectAssetR2Key(input.projectId, input.assetId, input.safeFilename)
    await r2PutObject({
      key: r2Key,
      body: input.buffer,
      contentType
    })
    const nextMeta = stampProjectAssetR2Metadata(mergedMeta, {
      r2Key,
      contentType,
      bytes: input.buffer.length
    })
    delete nextMeta.r2_upload_pending
    return (await input.pb.collection('project_assets').update(input.assetId, {
      metadata: nextMeta
    })) as Record<string, unknown>
  }

  const uint8 =
    input.buffer instanceof Uint8Array ? input.buffer : new Uint8Array(input.buffer)
  const formData = new FormData()
  formData.append('file', new Blob([uint8], { type: contentType }), input.safeFilename)
  formData.append('metadata', JSON.stringify(mergedMeta))
  return (await input.pb.collection('project_assets').update(
    input.assetId,
    formData
  )) as Record<string, unknown>
}

export async function deleteProjectAssetBlobIfR2 (
  metadata: Record<string, unknown> | null | undefined
): Promise<void> {
  const key = projectAssetR2KeyFromMetadata(metadata)
  if (!key) return
  try {
    await r2DeleteObject(key)
  } catch {
    // Best-effort; PocketBase row is still removed.
  }
}