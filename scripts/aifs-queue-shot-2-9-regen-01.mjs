/**
 * Shot 2_9 — regen #1 (first Claude drift), window 00:04:00–00:08:00 on Shot_2_9_d457 master.
 *
 * Approve-before-generation (same as 02B / echo): uploads + prompt patch by default.
 * Does NOT POST /api/generate/video unless:
 *   AIFS_CONFIRM_VIDEO_QUEUE=1 node scripts/aifs-queue-shot-2-9-regen-01.mjs
 *
 * Assets default from Alien Raptors Project store; override with env paths.
 */
import PocketBase from 'pocketbase'
import { readFileSync, existsSync, copyFileSync, mkdirSync } from 'fs'
import { basename, dirname } from 'path'
import { Blob } from 'node:buffer'
import {
  assertMayQueueAifsVideo,
  studioPanelUrl
} from './lib/aifs-video-queue-guard.mjs'

const ENV_PATH = '/Users/doughigson/dev/aielegance-main/.env'
const PID = 'if27sesu9gvxjrl'
const BASE = 'https://aifilmstud.io'
const MODEL = 'bytedance/seedance-2.5'
const DURATION = 4
const CLAUDE_ID = 'jqzzmzmdjpfrp57'
const CLAUDE_HEADSHOT_ASSET = 'j1g87nql478qna0'
const CLAUDE_TRAILER_FACE_ASSET = '5nx9ar61ee8s9k5'
const SCENE_HEADING = 'Shot 2_9 — NLE splice regens'
const SHOT_TITLE = '2_9 — Regen #1 Claude drift (00:04–00:08)'
/** Approved board (face-lock v3 neutral) — used when AIFS_CONFIRM_VIDEO_QUEUE=1 */
const SCENE_ID_APPROVED = 'uixmx3kb5vqouc0'
const SHOT_ID_APPROVED = 'bqvsgnb1a6tqdsj'
/** Override after v3 upload: SHOT_29_START_ASSET */
const START_ASSET_APPROVED = process.env.SHOT_29_START_ASSET || 'bpu7ydo0v7t11nz'
const FACE_LOCK_VERSION = Number(process.env.SHOT_29_FACE_LOCK_VERSION || '3') || 3

const PROJECT_STORE =
  process.env.AIFS_PROJECT_STORE ||
  '/Users/doughigson/Library/Application Support/Cursor/AgentStores/cursor_agent_stores/bc-b85d7ee9-3178-45aa-aa4c-72fd0c20d476/files'

const MASTER_MP4 =
  process.env.SHOT_29_MASTER ||
  `${PROJECT_STORE}/uploads/Shot_2_9_d457.mp4`
const ANCHOR_JPG =
  process.env.SHOT_29_ANCHOR ||
  `${PROJECT_STORE}/media/shot-2-9-regen-01/anchor_00-04-750.jpg`
const FACE_LOCK_V2_JPG =
  process.env.SHOT_29_FACE_LOCK_V2 ||
  `${PROJECT_STORE}/media/shot-2-9-regen-01/start_frame_claude_face_lock_v2.jpg`
const FACE_LOCK_V3_JPG =
  process.env.SHOT_29_FACE_LOCK_V3 ||
  `${PROJECT_STORE}/media/shot-2-9-regen-01/start_frame_claude_face_lock_v3.jpg`
const FACE_LOCK_V4_JPG =
  process.env.SHOT_29_FACE_LOCK_V4 ||
  `${PROJECT_STORE}/media/shot-2-9-regen-01/start_frame_claude_face_lock_v4.jpg`
const FACE_LOCK_APPROVED_JPG =
  FACE_LOCK_VERSION >= 4
    ? process.env.SHOT_29_FACE_LOCK || FACE_LOCK_V4_JPG
    : FACE_LOCK_VERSION >= 3
      ? process.env.SHOT_29_FACE_LOCK || FACE_LOCK_V3_JPG
      : process.env.SHOT_29_FACE_LOCK || FACE_LOCK_V2_JPG
const IDENTITY_JPG =
  process.env.SHOT_29_IDENTITY ||
  `${PROJECT_STORE}/media/shot-2-9-regen-01/identity_claude_hero_green_screen.jpg`
const WORK =
  process.env.SHOT_29_WORK ||
  '/Users/doughigson/Movies/Alien Raptors/ALIEN_RAPTORS_work/refs/shot-2-9-regen-01'

const MOTION_ANCHOR = `Exactly 4 seconds. Cast in this panel: CLAUDE.
EXT. NIGHT — EXTERIOR ONLY. Photoreal cinematic ONE locked continuous shot matching the start anchor: Claude from behind on a moonlit woods path, flashlight spill on dry tan leafless brush, lifted blacks. He turns from walking away toward camera over the full clip — olive-grey/tan button work shirt (sandy work shirt, not charcoal), wild grey hair, salt-and-pepper beard with visible brown in the beard (not solid white wizard bush), weathered elderly American face — NOT Kris Kristofferson, NOT a country-icon square jaw read. Subtle natural step and turn; match light direction from anchor into the frontal beat. Master splice window IN 00:04:00 OUT 00:08:00 on Shot_2_9_d457 — silent picture; keep master audio in the NLE. 24fps. 1080p 16:9. No subtitles.`

const MOTION_FACE_LOCK_V2 = `Exactly 4 seconds. Cast in this panel: CLAUDE.
EXT. NIGHT — EXTERIOR ONLY. Photoreal cinematic ONE locked continuous shot matching the approved face-lock start still @ 00:05 master: Claude on a moonlit woods path, subtle turn or settle toward camera, flashlight spill on dry tan leafless brush, lifted blacks — olive-grey/tan button work shirt (sandy work shirt, not charcoal, not dark denim), messy dark-brown/grey hair, salt-and-pepper beard with visible brown (not solid white wizard bush, not Kris Kristofferson KK look), weathered elderly American face minutes after prior woods action — NOT country-icon square jaw, NOT a different actor. Hold composition and light from the start frame; natural micro-motion only. Master splice window IN 00:04:00 OUT 00:08:00 on Shot_2_9_d457 — silent picture; keep master audio in the NLE. 24fps. 1080p 16:9. No subtitles.`

const MOTION_FACE_LOCK_V3 = `Exactly 4 seconds. Cast in this panel: CLAUDE.
EXT. NIGHT — EXTERIOR ONLY. Photoreal cinematic ONE locked continuous shot matching the approved face-lock v3 start still @ 00:05 master: Claude on a moonlit woods path, subtle turn or settle toward camera, flashlight spill on dry tan leafless brush, lifted blacks — olive-grey/tan button work shirt (sandy work shirt, not charcoal, not dark denim), neutral calm expression, messy dark-brown/grey hair, salt-and-pepper beard with visible brown (not solid white wizard bush, not Kris Kristofferson KK look), weathered elderly American face from approved neutral trailer identity — NOT country-icon square jaw, NOT a different actor. Hold composition and light from the start frame; natural micro-motion only. Master splice window IN 00:04:00 OUT 00:08:00 on Shot_2_9_d457 — silent picture; keep master audio in the NLE. 24fps. 1080p 16:9. No subtitles.`

const MOTION_FACE_LOCK_V4 = `Exactly 4 seconds. Cast in this panel: CLAUDE.
EXT. NIGHT — EXTERIOR ONLY. Photoreal cinematic ONE locked continuous shot matching the approved face-lock v4 start still @ 00:05 master: Claude on a moonlit woods path, subtle turn or settle toward camera, flashlight spill on dry tan leafless brush, lifted blacks — olive-grey/tan button work shirt (sandy work shirt, not charcoal, not dark denim), neutral calm expression, messy dark-brown/grey hair, salt-and-pepper beard with visible brown (not solid white wizard bush, not Kris Kristofferson KK look), weathered elderly American face at correct medium-shot head scale from approved v4 still — NOT country-icon square jaw, NOT a different actor, NOT oversized pasted head. Hold composition and light from the start frame; natural micro-motion only. Master splice window IN 00:04:00 OUT 00:08:00 on Shot_2_9_d457 — silent picture; keep master audio in the NLE. 24fps. 1080p 16:9. No subtitles.`

const NEGATIVE =
  'Kris Kristofferson likeness, Kris Kristofferson, KK face, pure white wizard beard, solid white bush beard, charcoal shirt, dark charcoal work shirt, black denim jacket, cap, hat, face drift, different actor, younger man, clean shaven, daylight, interior, comedy, jump cut, fast camera move, shaky cam, subtitles, captions'

const env = {}
for (const line of readFileSync(ENV_PATH, 'utf8').split('\n')) {
  const m = line.match(/^([^#=]+)=(.*)$/)
  if (m) env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '')
}

if (process.env.AIFS_CONFIRM_VIDEO_QUEUE) {
  if (!existsSync(FACE_LOCK_APPROVED_JPG)) {
    throw new Error(`Missing approved start frame: ${FACE_LOCK_APPROVED_JPG}`)
  }
} else {
  for (const p of [MASTER_MP4, ANCHOR_JPG]) {
    if (!existsSync(p)) throw new Error(`Missing required file: ${p}`)
  }
}

const pb = new PocketBase(`${BASE}/pb`)
await pb.collection('_superusers').authWithPassword(
  env.POCKETBASE_ADMIN_EMAIL,
  env.POCKETBASE_ADMIN_PASSWORD
)
const proj = await pb.collection('creative_projects').getOne(PID)
const client = await pb.collection('users').impersonate(proj.owned_by, 3600)
const bearer = `Bearer ${client.authStore.token}`
const ownerId =
  typeof proj.owned_by === 'string' ? proj.owned_by : proj.owned_by?.id

async function ensureScene () {
  const scenes = await pb.collection('creative_scenes').getFullList({
    filter: `project="${PID}"`,
    sort: 'sort_order'
  })
  let scene = scenes.find((s) => (s.heading || '').trim() === SCENE_HEADING)
  if (scene) return scene
  const maxOrder = scenes.reduce((m, s) => Math.max(m, Number(s.sort_order) || 0), 0)
  scene = await pb.collection('creative_scenes').create({
    owned_by: ownerId,
    project: PID,
    sort_order: maxOrder + 1,
    heading: SCENE_HEADING,
    summary:
      'Timeline splice regens on editor master Shot_2_9_d457 — Seedance 2.5 windows; audio stays on master.',
    body: ''
  })
  console.log('Created scene:', scene.id, SCENE_HEADING)
  return scene
}

async function ensureShot (sceneId) {
  const shots = await pb.collection('creative_shots').getFullList({
    filter: `scene="${sceneId}"`,
    sort: 'sort_order'
  })
  let shot = shots.find((s) => (s.title || '').trim() === SHOT_TITLE)
  if (shot) return { shot, panelIndex: shots.findIndex((s) => s.id === shot.id) }
  const sortOrder =
    shots.reduce((m, s) => Math.max(m, Number(s.sort_order) || 0), 0) + 1
  shot = await pb.collection('creative_shots').create({
    owned_by: ownerId,
    project: PID,
    scene: sceneId,
    sort_order: sortOrder,
    title: SHOT_TITLE,
    description:
      'Replace 00:04:00–00:08:000 on Shot_2_9_d457 (first frontal Claude drift). Seedance 2.5 · 4s · silent gen.',
    shot_type: 'medium',
    camera_move: 'static',
    duration_seconds: DURATION,
    video_prompt: MOTION,
    negative_prompt: NEGATIVE
  })
  const all = await pb.collection('creative_shots').getFullList({
    filter: `scene="${sceneId}"`,
    sort: 'sort_order'
  })
  console.log('Created shot:', shot.id, SHOT_TITLE)
  return { shot, panelIndex: all.findIndex((s) => s.id === shot.id) }
}

async function uploadAsset ({ filePath, kind, title, notes, metadata }) {
  const fd = new FormData()
  fd.append('file', new Blob([readFileSync(filePath)]), basename(filePath))
  fd.append('kind', kind)
  fd.append('title', title)
  fd.append('notes', notes)
  fd.append('metadata', JSON.stringify(metadata))
  const res = await fetch(`${BASE}/api/projects/${PID}/assets/upload`, {
    method: 'POST',
    headers: { Authorization: bearer },
    body: fd
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`upload ${title} ${res.status} ${text.slice(0, 300)}`)
  return JSON.parse(text).asset
}

async function stageLocalImage (filePath) {
  const fd = new FormData()
  fd.append('file', new Blob([readFileSync(filePath)]), basename(filePath))
  const j = await fetch(`${BASE}/api/generate/video/start-frame`, {
    method: 'POST',
    headers: { Authorization: bearer },
    body: fd
  }).then((r) => r.json())
  if (!j.url) throw new Error(`stage failed ${JSON.stringify(j).slice(0, 200)}`)
  return j.url.startsWith('http') ? j.url : `${BASE}${j.url}`
}

function claudeCharacterRefFromAsset () {
  return {
    name: 'CLAUDE',
    description:
      'Elderly rugged American man — bible HEADSHOT MAIN (gray + brown beard, tan/olive work shirt). Match j1g87nql478qna0 exactly; not Kris Kristofferson.',
    imageUrl: `${BASE}/api/projects/${PID}/assets/${CLAUDE_HEADSHOT_ASSET}/media`
  }
}

async function queueApprovedFaceLock () {
  assertMayQueueAifsVideo()

  const SCENE = process.env.SHOT_29_SCENE || SCENE_ID_APPROVED
  const SHOT = process.env.SHOT_29_SHOT || SHOT_ID_APPROVED
  const startAssetId = process.env.SHOT_29_START_ASSET || START_ASSET_APPROVED
  const useV3 = FACE_LOCK_VERSION >= 3
  const MOTION = useV3 ? MOTION_FACE_LOCK_V3 : MOTION_FACE_LOCK_V2

  const startRow = await pb.collection('project_assets').getOne(startAssetId)
  if (startRow.metadata?.shot_id && startRow.metadata.shot_id !== SHOT) {
    throw new Error(`Start asset ${startAssetId} is not for shot ${SHOT}`)
  }

  await fetch(`${BASE}/api/projects/${PID}/scenes/${SCENE}/shots/${SHOT}`, {
    method: 'PATCH',
    headers: { Authorization: bearer, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      videoPrompt: MOTION,
      negativePrompt: NEGATIVE,
      durationSeconds: DURATION
    })
  })

  const frameUrl = await stageLocalImage(FACE_LOCK_APPROVED_JPG)
  const claudeRef = claudeCharacterRefFromAsset()
  const identityRefAssetId =
    process.env.CLAUDE_NEUTRAL_TRAILER_ASSET ||
    (useV3 ? startRow.metadata?.claude_neutral_trailer_asset : null) ||
    CLAUDE_TRAILER_FACE_ASSET
  const identityUrl = `${BASE}/api/projects/${PID}/assets/${identityRefAssetId}/media`
  const extraRefs = []
  if (existsSync(IDENTITY_JPG)) {
    extraRefs.push(await stageLocalImage(IDENTITY_JPG))
  }

  const body = {
    model: MODEL,
    aspectRatio: '16:9',
    resolution: '1080p',
    projectId: PID,
    sceneId: SCENE,
    shotId: SHOT,
    prompt: MOTION,
    negativePrompt: NEGATIVE,
    frameImageUrl: frameUrl,
    durationSeconds: DURATION,
    generateAudio: false,
    includeSpokenDialogue: false,
    characterReferences: [claudeRef],
    referenceImageUrls: [claudeRef.imageUrl, identityUrl, ...extraRefs]
  }

  const jobRes = await fetch(`${BASE}/api/generate/video`, {
    method: 'POST',
    headers: { Authorization: bearer, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
  const jobText = await jobRes.text()
  if (!jobRes.ok) throw new Error(`video ${jobRes.status} ${jobText.slice(0, 400)}`)
  const job = JSON.parse(jobText)
  const videoJobId = job.jobId || job.id || null
  const panelUrl = studioPanelUrl(PID, SCENE, SHOT)
  const statusUrl = videoJobId
    ? `${BASE}/api/generate/video/status?jobId=${encodeURIComponent(videoJobId)}`
    : null

  const startMeta = {
    ...(startRow.metadata || {}),
    pending_approval: false,
    video_job_id: videoJobId,
    generation_status: job.status || 'queued',
    canonical_2_9_regen_01: true
  }
  await pb.collection('project_assets').update(startAssetId, { metadata: startMeta })

  const result = {
    projectId: PID,
    sceneId: SCENE,
    shotId: SHOT,
    storyboardStartAssetId: startAssetId,
    claudeHeadshotAssetId: CLAUDE_HEADSHOT_ASSET,
    claudeIdentityRefAssetId: identityRefAssetId,
    faceLockVersion: useV3 ? 3 : 2,
    model: MODEL,
    durationSeconds: DURATION,
    videoJobId,
    status: job.status || 'queued',
    panelUrl,
    statusUrl,
    storyboardUrl: `${BASE}/projects/${PID}/storyboard?scene=${SCENE}`
  }
  console.log(`\nQueued Shot 2_9 regen #1 (face-lock v${useV3 ? 3 : 2} approved):`, videoJobId)
  console.log(JSON.stringify(result, null, 2))
  return result
}

if (process.env.AIFS_CONFIRM_VIDEO_QUEUE) {
  await queueApprovedFaceLock()
  process.exit(0)
}

const MOTION = MOTION_ANCHOR

const scene = await ensureScene()
const { shot, panelIndex } = await ensureShot(scene.id)
const SCENE = scene.id
const SHOT = shot.id

mkdirSync(WORK, { recursive: true })
const anchorCopy = `${WORK}/anchor_00-04-750.jpg`
copyFileSync(ANCHOR_JPG, anchorCopy)
console.log('Local ref copy:', anchorCopy)

const startMeta = {
  scene_id: SCENE,
  shot_id: SHOT,
  panel_index: panelIndex >= 0 ? panelIndex : 0,
  frame_role: 'start',
  source: 'storyboard_frame',
  character_ids: [CLAUDE_ID],
  character_names: ['CLAUDE'],
  regen_note: 'Shot 2_9 regen #1 — anchor @ 00:04:750',
  shot_2_9_regen: 1,
  master_in_tc: '00:04:00',
  master_out_tc: '00:08:00',
  master_file: 'Shot_2_9_d457.mp4',
  claude_headshot_asset: CLAUDE_HEADSHOT_ASSET,
  pending_approval: true,
  canonical_2_9_regen_01: true
}

const startAsset = await uploadAsset({
  filePath: ANCHOR_JPG,
  kind: 'storyboard',
  title: '2_9 R1 — anchor start (00:04:750)',
  notes: 'Temporal anchor — Claude from behind, tan shirt; regen #1 drift window.',
  metadata: startMeta
})
console.log('Storyboard start:', startAsset.id)

const oldStarts = await pb.collection('project_assets').getFullList({
  filter: `project="${PID}" && kind="storyboard"`
})
for (const a of oldStarts) {
  if (a.id === startAsset.id) continue
  if (a.metadata?.shot_id !== SHOT) continue
  if (a.metadata?.frame_role === 'end') continue
  const meta = { ...(a.metadata || {}), superseded_by: startAsset.id, archived_2_9_r1: true }
  delete meta.shot_id
  await pb.collection('project_assets').update(a.id, { metadata: meta })
}

if (existsSync(IDENTITY_JPG)) {
  const idAsset = await uploadAsset({
    filePath: IDENTITY_JPG,
    kind: 'other',
    title: '2_9 R1 — Claude identity (green hero)',
    notes: 'Secondary identity ref for video panel — primary is bible HEADSHOT MAIN.',
    metadata: {
      shot_id: SHOT,
      scene_id: SCENE,
      character_id: CLAUDE_ID,
      shot_2_9_regen: 1
    }
  })
  console.log('Identity ref asset:', idAsset.id)
}

const srcVid = await uploadAsset({
  filePath: MASTER_MP4,
  kind: 'video',
  title: '2_9 — REPLACE SOURCE (Shot_2_9_d457)',
  notes:
    'Editor master — regen #1 splices 00:04–00:08 only (Claude frontal drift). Audio unchanged on master.',
  metadata: {
    shot_id: SHOT,
    scene_id: SCENE,
    source: 'editor_export',
    master_in_tc: '00:04:00',
    master_out_tc: '00:08:00',
    shot_2_9_regen: 1
  }
})
console.log('Archived master MP4:', srcVid.id)

await fetch(`${BASE}/api/projects/${PID}/scenes/${SCENE}/shots/${SHOT}`, {
  method: 'PATCH',
  headers: { Authorization: bearer, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    videoPrompt: MOTION,
    negativePrompt: NEGATIVE,
    durationSeconds: DURATION
  })
})

const panelUrl = studioPanelUrl(PID, SCENE, SHOT)
const storyboardUrl = `${BASE}/projects/${PID}/storyboard?scene=${SCENE}`

const result = {
  projectId: PID,
  sceneId: SCENE,
  shotId: SHOT,
  shotTitle: SHOT_TITLE,
  storyboardStartAssetId: startAsset.id,
  masterVideoAssetId: srcVid.id,
  claudeHeadshotAssetId: CLAUDE_HEADSHOT_ASSET,
  model: MODEL,
  durationSeconds: DURATION,
  panelUrl,
  storyboardUrl,
  videoJobId: null,
  status: 'pending_approval'
}

console.log('\n--- Shot 2_9 regen #1 (pending approval) ---')
console.log(JSON.stringify(result, null, 2))
console.log('Panel (review settings, then Generate):', panelUrl)
console.log('Storyboard:', storyboardUrl)

console.log('\nNo video job queued (credits protected).')
console.log(
  'After you approve settings in the panel, click Generate — or run:'
)
console.log('  AIFS_CONFIRM_VIDEO_QUEUE=1 node scripts/aifs-queue-shot-2-9-regen-01.mjs')