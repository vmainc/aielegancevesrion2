import { createError } from 'h3'
import type PocketBase from 'pocketbase'
import { castNameAppearsInText } from '~/lib/cast-name-convention'
import {
  buildFullVideoGenerationPrompt,
  findCharactersInShot,
  type ProjectCharacterRef,
  projectCharacterRefToCastMember
} from '~/lib/shot-character-continuity'
import { buildCharacterPlateMap } from '~/lib/character-plate-refs'
import { costumePlateUrlsById, normalizeCostumes } from '~/lib/costume-lock'
import {
  resolveVideoNegativePromptForShot,
  stripStrictExclusionsFromPrompt
} from '~/lib/video-negative-prompt'
import { mapStoryboardFrameAssetsToShots } from '~/lib/storyboard-panel-assets'
import { videoPanelPrefillDurationSeconds } from '~/lib/video-panel-prefill-duration'
import { parseVideoGenerationResolution } from '~/lib/video-generation-prefs'
import { projectAssetMediaPath } from '~/lib/project-asset-playback-url'
import { resolveSetLock } from '~/lib/set-lock'
import { pbRecordToBibleEntity } from '~/server/utils/bible-entity-map'
import { pbRecordToCreativeProject } from '~/server/utils/creative-project-map'
import { projectIdOnSceneRow } from '~/server/utils/creative-scene-map'
import { pbRecordToCreativeShot } from '~/server/utils/creative-shot-map'
import { listProjectAssetsForProject } from '~/server/utils/list-project-assets-pb'
import { pbRecordToProjectAsset } from '~/server/utils/project-asset-map'
import { resolveProductionBibleForGeneration } from '~/server/utils/resolve-production-bible-for-generation'
import { mergeProductionBibleGenerationOptions } from '~/lib/production-bible-generation-context'
import { splitEmbeddedSpokenDialogueForVideoForm } from '~/lib/video-generation-audio-policy'
import { normalizeCharacterNameKey } from '~/lib/cast-name-convention'
import {
  appendClipPacingDirective,
  scaleActTimingsInMotionPrompt
} from '~/lib/video-clip-act-timing'
import { dialoguePrefillForShot } from '~/lib/project-shot-dialogue-prefill'
import type { VideoGenerationPrefill } from '~/lib/video-generation-prefill'
import type { ProjectAspectRatio } from '~/types/creative-project'

async function loadProjectCharacterRefs (
  pb: PocketBase,
  projectId: string,
  userId: string
): Promise<ProjectCharacterRef[]> {
  const charRows = await pb.collection('creative_characters').getFullList({
    filter: `project="${projectId}"`,
    batch: 200
  })

  const characters = charRows.map(r => {
    const row = r as Record<string, unknown>
    return {
      id: String(row.id),
      name: String(row.name || ''),
      roleDescription: String(row.role_description || ''),
      appearanceDescription: String(row.appearance_description || ''),
      signatureDetails: String(row.signature_details || ''),
      avoidDescription: String(row.avoid_description || ''),
      voiceDescription: String(row.voice_description || ''),
      costumes: normalizeCostumes(row.costumes)
    }
  })

  const assetRows = await listProjectAssetsForProject(pb, projectId, userId, { kind: 'character' })
  const assets = assetRows.map(r => pbRecordToProjectAsset(r as Record<string, unknown>, pb))
  const plates = buildCharacterPlateMap(
    characters,
    assets,
    (a) => (a.id ? projectAssetMediaPath(projectId, a.id) : (a.fileUrl || '').trim())
  )

  return characters.map(c => {
    const hit = plates.get(c.id)
    return {
      id: c.id,
      name: c.name,
      roleDescription: c.roleDescription,
      appearanceDescription: c.appearanceDescription || undefined,
      signatureDetails: c.signatureDetails || undefined,
      avoidDescription: c.avoidDescription || undefined,
      voiceDescription: c.voiceDescription || undefined,
      costumes: c.costumes,
      costumePlates: costumePlateUrlsById(
        assets,
        c.id,
        (a) => (a.id ? projectAssetMediaPath(projectId, a.id) : (a.fileUrl || '').trim())
      ),
      portraitUrl: hit?.url || null,
      plateUrls: hit?.plateUrls || [],
      portraitNotes: hit?.notes,
      portraitPromptUsed: hit?.promptUsed
    }
  })
}

function projectAspectForVideo (aspect?: string): VideoGenerationPrefill['aspectRatio'] {
  if (aspect === '9:16') return '9:16'
  if (aspect === '1:1') return '1:1'
  return '16:9'
}

/** Match client video step: project storyboard assets + in-memory kind filter fallbacks. */
async function loadStoryboardAssetsForPanelPrefill (
  pb: PocketBase,
  projectId: string,
  userId: string
): Promise<unknown[]> {
  const byId = new Map<string, unknown>()

  const ingest = (rows: unknown[]) => {
    for (const r of rows) {
      const row = r as Record<string, unknown>
      const id = String(row.id || '')
      if (!id) continue
      const kind = String(row.kind || '')
      if (kind && kind !== 'storyboard') continue
      byId.set(id, r)
    }
  }

  try {
    ingest(await listProjectAssetsForProject(pb, projectId, userId, { kind: 'storyboard' }))
  } catch {
    /* try broader queries */
  }

  try {
    ingest(await listProjectAssetsForProject(pb, projectId, userId))
  } catch {
    /* last resort below */
  }

  if (byId.size === 0) {
    try {
      const all = await pb.collection('project_assets').getFullList({
        filter: `owned_by = "${userId}"`,
        sort: '-created',
        batch: 400
      })
      for (const r of all) {
        const row = r as Record<string, unknown>
        const pid =
          typeof row.project === 'string'
            ? row.project
            : (row.project as { id?: string })?.id
        if (pid !== projectId) continue
        if (String(row.kind || '') !== 'storyboard') continue
        const id = String(row.id || '')
        if (id) byId.set(id, r)
      }
    } catch {
      /* empty */
    }
  }

  return [...byId.values()]
}

/** Build video-generation prefill from saved project panel ids (authoritative in production). */
export async function buildVideoPanelPrefill (input: {
  pb: PocketBase
  userId: string
  projectId: string
  sceneId: string
  shotId: string
  /** When set, only these cast members are woven into the production prompt. */
  characterIds?: string[]
  /** When false, omit cast continuity from the motion prompt. */
  applyProjectLook?: boolean
}): Promise<VideoGenerationPrefill> {
  const {
    pb,
    userId,
    projectId,
    sceneId,
    shotId,
    characterIds: characterIdsFilter,
    applyProjectLook = true
  } = input

  const projectRow = await pb.collection('creative_projects').getOne(projectId)
  const project = pbRecordToCreativeProject(projectRow as Parameters<typeof pbRecordToCreativeProject>[0])

  const sceneRow = await pb.collection('creative_scenes').getOne(sceneId)
  if (projectIdOnSceneRow(sceneRow as Record<string, unknown>) !== projectId) {
    throw createError({ statusCode: 400, message: 'Scene does not belong to this project' })
  }

  const shotRow = await pb.collection('creative_shots').getOne(shotId)
  const shot = pbRecordToCreativeShot(shotRow as Parameters<typeof pbRecordToCreativeShot>[0])
  if (shot.sceneId !== sceneId) {
    throw createError({ statusCode: 400, message: 'Shot does not belong to this scene' })
  }

  const shotList = await pb.collection('creative_shots').getFullList({
    filter: `scene="${sceneId}"`,
    sort: 'sort_order',
    batch: 200
  })
  const sceneShots = shotList
    .map(r => pbRecordToCreativeShot(r as Parameters<typeof pbRecordToCreativeShot>[0]))
    .sort((a, b) => a.sortOrder - b.sortOrder)

  const storyboardRows = await loadStoryboardAssetsForPanelPrefill(pb, projectId, userId)
  const storyboardAssets = storyboardRows.map(r =>
    pbRecordToProjectAsset(r as Record<string, unknown>, pb)
  )
  const frameMap = mapStoryboardFrameAssetsToShots(sceneShots, storyboardAssets, sceneId).get(shotId)
  const startAsset = frameMap?.start
  if (!startAsset?.id) {
    throw createError({
      statusCode: 400,
      message: 'No storyboard frame saved for this panel — generate an image on Storyboard first.'
    })
  }
  const endAsset = frameMap?.end

  let cast = await loadProjectCharacterRefs(pb, projectId, userId)
  if (characterIdsFilter !== undefined) {
    const allowed = new Set(characterIdsFilter.filter(Boolean))
    cast = cast.filter((c) => allowed.has(c.id))
  } else {
    // Union storyboard still + motion prompt cast lines (e.g. CLAUDE on still, RAPTOR on video).
    cast = findCharactersInShot(shot, cast)
  }
  const castMembers = cast.map(c => projectCharacterRefToCastMember(c))

  let locationId: string | undefined
  try {
    const entityRows = await pb.collection('bible_entities').getFullList({
      filter: `project="${projectId}"`,
      batch: 200
    })
    const entities = entityRows.map((r) =>
      pbRecordToBibleEntity(r as Parameters<typeof pbRecordToBibleEntity>[0])
    )
    const lock = resolveSetLock({
      sceneHeading: String(sceneRow.heading || ''),
      entities
    })
    if (lock?.entityId) locationId = lock.entityId
  } catch {
    /* bible optional */
  }

  const { context: productionBible } = await resolveProductionBibleForGeneration(pb, projectId, {
    ...mergeProductionBibleGenerationOptions(),
    sceneId,
    shotId,
    characterIds: cast.map((c) => c.id)
  })

  const promptCtx = {
    director: project.director,
    continuityMemory: project.continuityMemory,
    aspectRatio: project.aspectRatio,
    sceneTitle: String(sceneRow.heading || ''),
    sceneSummary: String(sceneRow.summary || ''),
    cast: castMembers
  }

  const negativePrompt = resolveVideoNegativePromptForShot(shot, promptCtx).trim()

  const fullPrompt = buildFullVideoGenerationPrompt({
    director: project.director,
    continuityMemory: project.continuityMemory,
    aspectRatio: project.aspectRatio as ProjectAspectRatio,
    targetLength: project.targetLength,
    scene: {
      id: sceneId,
      heading: String(sceneRow.heading || ''),
      summary: String(sceneRow.summary || '')
    },
    shot,
    cast,
    productionBible,
    applyProjectLook
  }).trim()

  let prompt = negativePrompt
    ? stripStrictExclusionsFromPrompt(fullPrompt)
    : fullPrompt

  if (!prompt && !negativePrompt) {
    throw createError({ statusCode: 400, message: 'This panel has no production prompt yet.' })
  }

  const dialogueSplit = splitEmbeddedSpokenDialogueForVideoForm(prompt || fullPrompt)
  prompt = dialogueSplit.prompt || prompt || fullPrompt

  const clipSeconds = videoPanelPrefillDurationSeconds(Number(shot.durationSeconds) || 5)
  prompt = scaleActTimingsInMotionPrompt(prompt, clipSeconds)
  prompt = appendClipPacingDirective(prompt, clipSeconds)

  if (characterIdsFilter === undefined && dialogueSplit.dialogueTurns.length) {
    const speakerNames = dialogueSplit.dialogueTurns
      .map((t) => (t.speakerName || '').trim())
      .filter(Boolean)
    if (speakerNames.length) {
      cast = findCharactersInShot(shot, cast, { extraNames: speakerNames })
    }
  }

  const castByName = new Map(
    cast.map((c) => [normalizeCharacterNameKey(c.name), c.id] as const)
  )
  const dialogueSource =
    dialogueSplit.dialogueTurns.length > 0
      ? dialogueSplit.dialogueTurns
      : dialoguePrefillForShot(shotId) || []

  const panelCastSupplements: NonNullable<VideoGenerationPrefill['panelCastSupplements']> = []
  const startMeta =
    startAsset.metadata && typeof startAsset.metadata === 'object'
      ? (startAsset.metadata as Record<string, unknown>)
      : {}
  const stagedResolutionRaw =
    typeof startMeta.video_resolution === 'string' ? startMeta.video_resolution.trim() : ''
  const stagedResolution = stagedResolutionRaw
    ? parseVideoGenerationResolution(stagedResolutionRaw)
    : undefined
  const stagedGenerateAudio =
    startMeta.video_generate_audio === true || startMeta.generate_audio === true
  const neutralTrailerAssetId =
    typeof startMeta.claude_neutral_trailer_asset === 'string'
      ? startMeta.claude_neutral_trailer_asset.trim()
      : ''
  if (neutralTrailerAssetId && neutralTrailerAssetId !== startAsset.id) {
    panelCastSupplements.push({
      name: 'CLAUDE',
      description:
        'Neutral trailer face/hair lock — calm expression, salt-and-pepper beard with brown, messy dark-brown/grey hair. Wardrobe comes from motion prompt and master plate (olive/tan work shirt), not trailer denim.',
      imageUrl: projectAssetMediaPath(projectId, neutralTrailerAssetId)
    })
  }

  const dialogueTurns =
    dialogueSource.length > 0
      ? dialogueSource.map((t) => {
          const key = normalizeCharacterNameKey((t.speakerName || '').replace(/\(.*\)/, '').trim())
          let speakerId = t.speakerId || (key ? castByName.get(key) : undefined)
          if (!speakerId && key) {
            const fuzzy = cast.find(
              (c) =>
                normalizeCharacterNameKey(c.name) === key ||
                castNameAppearsInText(c.name, t.speakerName || '')
            )
            speakerId = fuzzy?.id
          }
          return {
            speakerId,
            speakerName: t.speakerName || undefined,
            line: t.line,
            tone: t.tone || 'neutral'
          }
        })
      : undefined

  return {
    prompt,
    negativePrompt: negativePrompt || undefined,
    startFrameUrl: projectAssetMediaPath(projectId, startAsset.id),
    endFrameUrl: endAsset?.id ? projectAssetMediaPath(projectId, endAsset.id) : undefined,
    aspectRatio: projectAspectForVideo(project.aspectRatio),
    resolution: stagedResolution,
    durationSeconds: videoPanelPrefillDurationSeconds(Number(shot.durationSeconds) || 5),
    projectId,
    saveToProject: true,
    shotTitle: shot.title || undefined,
    sceneId,
    shotId,
    characterIds: cast.map((c) => c.id),
    locationId,
    source: 'project_video_panel',
    productionBibleContext: productionBible ?? undefined,
    includeSpokenDialogue:
      dialogueSplit.includeSpokenDialogue || (dialogueTurns?.length ? true : undefined),
    generateAudio:
      stagedGenerateAudio || (dialogueTurns?.length ? true : undefined),
    includeAmbientSound: dialogueSplit.includeAmbientSound || undefined,
    ambientSoundPrompt: dialogueSplit.ambientSoundPrompt,
    dialogueTurns,
    panelCastSupplements: panelCastSupplements.length ? panelCastSupplements : undefined
  }
}
