import { createError, getRouterParam, readBody } from 'h3'
import { requireProjectOwner } from '~/server/utils/bible-project-access'
import { fetchBinaryFromUrlForIngest } from '~/server/utils/fetch-url-for-project-ingest'
import {
  parseMusicResultIdFromPath,
  readMusicGenerationResult
} from '~/server/utils/music-generation-store'
import {
  parseVoiceoverResultIdFromPath,
  readVoiceoverGenerationResult
} from '~/server/utils/voiceover-generation-store'
import { parseVideoStartFrameRef } from '~/lib/video-start-frame-ref'
import { readVideoStartFrame } from '~/server/utils/video-start-frame-store'
import {
  formatPocketBaseRecordError,
  isPocketBaseMissingCollectionError,
  pocketBaseErrorStatus
} from '~/server/utils/pb-missing-collection-error'
import { pbRecordToProjectAsset } from '~/server/utils/project-asset-map'
import { createProjectAssetWithBlob } from '~/server/utils/project-asset-storage'
import { syncProjectToBibleSafe } from '~/server/utils/sync-project-to-bible'
import { resolveOpenRouterApiKey } from '~/server/utils/server-env'
import type { ProjectAssetKind } from '~/types/project-asset'

const KINDS: ProjectAssetKind[] = ['script', 'character', 'storyboard', 'video', 'other']
const MAX_FILE_BYTES = 157_286_400

export default defineEventHandler(async (event) => {
  const projectId = getRouterParam(event, 'id')
  if (!projectId) {
    throw createError({ statusCode: 400, message: 'Missing project id' })
  }

  const { pb, access } = await requireProjectOwner(event, projectId)
  const body = await readBody(event).catch(() => null) as Record<string, unknown> | null

  const sourceUrl = typeof body?.url === 'string' ? body.url.trim() : ''
  const kindRaw = typeof body?.kind === 'string' ? body.kind.trim() : 'video'
  const title = typeof body?.title === 'string' ? body.title.trim() : ''
  const notes = typeof body?.notes === 'string' ? body.notes.trim() : ''

  if (!sourceUrl) {
    throw createError({ statusCode: 400, message: 'url is required' })
  }
  if (!title) {
    throw createError({ statusCode: 400, message: 'title is required' })
  }

  const kind = KINDS.includes(kindRaw as ProjectAssetKind) ? (kindRaw as ProjectAssetKind) : null
  if (!kind) {
    throw createError({ statusCode: 400, message: `kind must be one of: ${KINDS.join(', ')}` })
  }

  let metadata: Record<string, unknown> | null = null
  if (body?.metadata && typeof body.metadata === 'object' && !Array.isArray(body.metadata)) {
    metadata = body.metadata as Record<string, unknown>
  }

  const config = useRuntimeConfig()
  const openRouterKey = resolveOpenRouterApiKey(config)

  const musicResultId = parseMusicResultIdFromPath(sourceUrl)
  const voiceoverResultId = parseVoiceoverResultIdFromPath(sourceUrl)
  const startFrameId = parseVideoStartFrameRef(sourceUrl)
  const metadataSource =
    metadata && typeof metadata.source === 'string' ? metadata.source.trim() : ''
  const isMusicAsset = metadataSource === 'music_generation' || Boolean(musicResultId)
  const isVoiceoverAsset =
    metadataSource === 'voiceover_generation' || Boolean(voiceoverResultId)
  const isAudioAsset = isMusicAsset || isVoiceoverAsset

  let buffer: Buffer
  let suggestedName: string

  if (musicResultId) {
    const staged = await readMusicGenerationResult(musicResultId)
    if (!staged) {
      throw createError({ statusCode: 404, message: 'Generated audio not found or expired — generate again.' })
    }
    buffer = staged.data
    suggestedName = `music_${musicResultId.slice(0, 8)}.mp3`
  } else if (voiceoverResultId) {
    const staged = await readVoiceoverGenerationResult(voiceoverResultId)
    if (!staged) {
      throw createError({
        statusCode: 404,
        message: 'Generated voiceover not found or expired — generate again.'
      })
    }
    buffer = staged.data
    suggestedName = `voiceover_${voiceoverResultId.slice(0, 8)}.mp3`
  } else if (startFrameId) {
    const staged = await readVideoStartFrame(startFrameId)
    if (!staged) {
      throw createError({
        statusCode: 404,
        message: 'Starting frame expired — re-generate or re-upload the frame, then save the clip again.'
      })
    }
    buffer = staged.data
    const ext = staged.mime.includes('png') ? 'png' : staged.mime.includes('webp') ? 'webp' : 'jpg'
    suggestedName = `video_seed_${startFrameId.slice(0, 8)}.${ext}`
  } else {
    const mediaKind =
      kind === 'storyboard' || kind === 'character' || kind === 'other'
        ? ('image' as const)
        : isAudioAsset
          ? ('audio' as const)
          : ('video' as const)

    const fetched = await fetchBinaryFromUrlForIngest(sourceUrl, {
      openRouterApiKey: openRouterKey || undefined,
      maxBytes: MAX_FILE_BYTES,
      timeoutMs: 180_000,
      mediaKind
    })
    buffer = fetched.buffer
    suggestedName = fetched.suggestedName
  }

  const safeFilename =
    suggestedName.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 180) ||
    (isVoiceoverAsset ? 'voiceover.mp3' : isMusicAsset ? 'music.mp3' : 'video.mp4')

  try {
    const created = await createProjectAssetWithBlob({
      pb,
      ownerId: access.ownerId,
      projectId,
      kind,
      title,
      notes: notes || 'Ingested from URL',
      metadata,
      buffer,
      safeFilename
    })
    await syncProjectToBibleSafe({
      pb,
      userId: access.ownerId,
      projectId,
      scopes: ['assets', 'characters']
    })
    return {
      asset: pbRecordToProjectAsset(created as Record<string, unknown>, pb)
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
    throw createError({
      statusCode: status >= 400 && status < 600 ? status : 500,
      message: detail || 'Could not ingest asset'
    })
  }
})
