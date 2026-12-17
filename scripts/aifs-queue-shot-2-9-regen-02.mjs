/**
 * Shot 2_9 — regen #2 (cut 2) — "Moose… where are you, boy?" @ ~00:11.8–14.3 on Shot_2_9_d457.
 *
 * Stage-only by default (no credits). Queue:
 *   AIFS_CONFIRM_VIDEO_QUEUE=1 node scripts/aifs-queue-shot-2-9-regen-02.mjs
 */
import PocketBase from 'pocketbase'
import { readFileSync, existsSync } from 'fs'
import { basename } from 'path'
import { Blob } from 'node:buffer'
import {
  assertMayQueueAifsVideo,
  studioPanelUrl
} from './lib/aifs-video-queue-guard.mjs'

const ENV_PATH = '/Users/doughigson/dev/aielegance-main/.env'
const PID = 'if27sesu9gvxjrl'
const BASE = 'https://aifilmstud.io'
const MODEL = 'bytedance/seedance-2.5'
const ASPECT_RATIO = '16:9'
const RESOLUTION = '1080p'
const DURATION = 4
const CLAUDE_ID = 'jqzzmzmdjpfrp57'
const CLAUDE_HEADSHOT_ASSET = 'j1g87nql478qna0'
const CLAUDE_NEUTRAL_TRAILER_ASSET_DEFAULT = '2tizafugi499qq2'
const SCENE_ID = 'uixmx3kb5vqouc0'
const SHOT_TITLE = '2_9 — Regen #2 off-screen call (00:11–00:15)'
const SHOT_2_8_REF = 'Shot_2_8_a430.mp4'
const SHOT_ID_PIN = (process.env.SHOT_29_R2_SHOT || 'qp50drhycmoqt01').trim()
const MASTER_FILE = 'Shot_2_9_d457.mp4'
const MASTER_ASSET = 'rwfc0q2eyxqgqi6'
const REGEN_01_APPROVED = 'ut07d8l419dj41v'
const PANEL_START_PIN_DEFAULT =
  process.env.SHOT_29_R2_PANEL_START_DEFAULT || 'gc1sr8jni24t8ka'
/** Coordinator likeness ref (trailer doorway — not woods start). */
const LIKENESS_REF_COORDINATOR = 'assets/039f6997-d936-4fb0-a1c3-ef1f6568c026.jpg'

const LIKENESS_POSITIVE = `Lean narrow jaw, hollow cheeks — wiry scraggly thin grey-dark tangled beard matching messy hair (NOT thick bushy white pillow beard, NOT puffy round KK full-moon face). Likeness from HEADSHOT MAIN + neutral trailer doorway ref (${LIKENESS_REF_COORDINATOR}) — wardrobe/scene from woods plate only.`

const PROJECT_STORE =
  process.env.AIFS_PROJECT_STORE ||
  '/Users/doughigson/Library/Application Support/Cursor/AgentStores/cursor_agent_stores/bc-b85d7ee9-3178-45aa-aa4c-72fd0c20d476/files'

const APPROVED_START_JPG =
  process.env.SHOT_29_R2_ANCHOR ||
  `${PROJECT_STORE}/media/shot-2-9-regen-02/regen-01-last-claude-start-frame.jpg`
const REGEN01_LAST_JPG =
  process.env.SHOT_29_R2_REGEN01_LAST ||
  `${PROJECT_STORE}/media/shot-2-9-regen-02/continuity_regen01_last_frame.jpg`
const MASTER_08_JPG =
  `${PROJECT_STORE}/media/shot-2-9-regen-02/continuity_master_00-08-000.jpg`

function resolveContinuityStartJpg () {
  if (process.env.SHOT_29_R2_ANCHOR?.trim()) return process.env.SHOT_29_R2_ANCHOR.trim()
  if (existsSync(APPROVED_START_JPG)) return APPROVED_START_JPG
  if (existsSync(REGEN01_LAST_JPG)) return REGEN01_LAST_JPG
  return MASTER_08_JPG
}

const IMAGE_PROMPT = `Cast in this panel: CLAUDE.
Night woods — camera 10–15 feet back on path. Claude MID-STRIDE walking forward on moonlit trail, FULL BODY in frame (head to boots), olive-tan button shirt, flashlight in hand, walking stick if in continuity. ${LIKENESS_POSITIVE} Face visible for lip read while walking. Woods/path/trees visible. No moose, dog in frame.`

const MOTION_IDENTITY_LED = `Exactly 4 seconds. Cast in this panel: CLAUDE only.
EXT. NIGHT — EXTERIOR ONLY. Photoreal cinematic ONE continuous shot — BACKGROUND LOCK: same night woods, path, moonlight, and flashlight spill as panel start (${process.env.SHOT_29_R2_START_ASSET?.trim() || PANEL_START_PIN_DEFAULT}); editor OUT 00:08:000 on master d457. No location change.

CAMERA: master 10–15 feet from Claude on the path — long/medium-wide, FULL BODY head-to-toe visible entire clip; static camera or very slow backward drift only (no push-in, no close-up, no hips-up crop).

MOTION (mandatory): Claude WALKS FORWARD continuously along the path all 4 seconds — clear leg steps, body translating through frame, not a static pose or idle head turn only. He may glance off-screen but keeps walking. Flashlight + walking stick grammar as start frame.

IDENTITY LOCK: ${LIKENESS_POSITIVE} HEADSHOT MAIN (${CLAUDE_HEADSHOT_ASSET}) + neutral trailer (${CLAUDE_NEUTRAL_TRAILER_ASSET_DEFAULT}). Sandy olive-tan shirt (NOT charcoal). No face drift.

PERFORMANCE (lip sync picture for NLE, silent gen): While walking, mouth OPEN and moving — clearly mouthing "Moose… where are you, boy?" (jaw/lips active entire call beat); tired searching expression; optional free hand cupped near mouth for call while still holding flashlight/stick plausible. Master dialogue mux 00:11.800–00:14.300 — do NOT generate audio. No dog, moose, raptor on screen.

Master splice IN 00:11:000 OUT 00:15:000 — silent. 24fps. 1080p 16:9. No subtitles.`

const NEGATIVE_IDENTITY_LED = [
  'Kris Kristofferson likeness',
  'Kris Kristofferson',
  'KK face',
  'Kris Kristofferson full moon face',
  'fat face',
  'round cheeks',
  'puffy face',
  'puffy jowls',
  'wide round jaw',
  'full moon face',
  'bushy white beard',
  'thick pillow beard',
  'thick bushy beard',
  'pure white wizard beard',
  'solid white bush beard',
  'charcoal shirt',
  'dark charcoal work shirt',
  'black denim jacket',
  'cap',
  'hat',
  'face drift',
  'different actor',
  'younger man',
  'clean shaven',
  'daylight',
  'interior',
  'comedy',
  'jump cut',
  'fast camera move',
  'shaky cam',
  'subtitles',
  'captions',
  'new background',
  'location change',
  'different woods',
  'studio backdrop',
  'daytime sky',
  'background replacement',
  'camera move',
  'zoom',
  'dolly',
  'pan',
  'relighting the set',
  'static pose',
  'standing still',
  'frozen in place',
  'no leg movement',
  'idle body',
  'portrait shot',
  'hips-up framing',
  'waist-up only',
  'push in zoom',
  'fast dolly in',
  'head turn only',
  'looking away without walking',
  'extra characters',
  'moose',
  'dog',
  'bloodhound',
  'raptor',
  'moose on screen',
  'dog in frame',
  'animal in frame',
  'static lips',
  'closed mouth throughout',
  'mouth not moving',
  'no lip movement',
  'talking without moving lips',
  'mute performance',
  'different face mid-clip',
  'morphing face',
  'extreme close-up',
  'tight face crop',
  'face fills frame',
  'macro close-up',
  'portrait-only framing'
].join(', ')

const env = {}
for (const line of readFileSync(ENV_PATH, 'utf8').split('\n')) {
  const m = line.match(/^([^#=]+)=(.*)$/)
  if (m) env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '')
}

const CONTINUITY_JPG = resolveContinuityStartJpg()

if (process.env.AIFS_CONFIRM_VIDEO_QUEUE && !existsSync(CONTINUITY_JPG)) {
  throw new Error(`Missing continuity start frame: ${CONTINUITY_JPG}`)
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

async function ensureShot (sceneId) {
  const shots = await pb.collection('creative_shots').getFullList({
    filter: `scene="${sceneId}"`,
    sort: 'sort_order'
  })
  if (SHOT_ID_PIN) {
    const pinned = shots.find((s) => s.id === SHOT_ID_PIN)
    if (pinned) {
      return { shot: pinned, panelIndex: shots.findIndex((s) => s.id === pinned.id) }
    }
  }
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
      'Cut 2 — off-screen dog call on Shot_2_9_d457. Continuity start @ regen #1 OUT (00:08). Replace 00:11:000–00:15:000. Seedance 4s silent.',
    shot_type: 'medium',
    camera_move: 'static',
    duration_seconds: DURATION,
    video_prompt: MOTION_IDENTITY_LED,
    negative_prompt: NEGATIVE_IDENTITY_LED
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
  if (!res.ok) throw new Error(`upload ${res.status} ${text.slice(0, 300)}`)
  return JSON.parse(text).asset || JSON.parse(text)
}

async function patchShot ({ sceneId, shotId }) {
  await fetch(`${BASE}/api/projects/${PID}/scenes/${sceneId}/shots/${shotId}`, {
    method: 'PATCH',
    headers: { Authorization: bearer, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: '2_9 R2 off-screen call 00:11-00:15',
      description:
        'NLE splice regen on d457 master. Start a45. CLAUDE only. Medium-wide framing + lip performance (NLE audio 11.8–14.3). Seedance 2.5 @ 1080p 16:9 silent.',
      shotType: 'long',
      cameraMove: 'static master 10-15ft',
      imagePrompt: IMAGE_PROMPT,
      videoPrompt: MOTION_IDENTITY_LED,
      negativePrompt: NEGATIVE_IDENTITY_LED,
      durationSeconds: DURATION
    })
  })
}

async function pinStart ({ sceneId, shotId, panelIndex, sortOrder, startAssetId }) {
  const oldStarts = await pb.collection('project_assets').getFullList({
    filter: `project="${PID}" && kind="storyboard"`,
    batch: 200
  })
  for (const a of oldStarts) {
    if (a.id === startAssetId) continue
    if (a.metadata?.shot_id !== shotId) continue
    if (a.metadata?.frame_role === 'end') continue
    const meta = { ...(a.metadata || {}), superseded_by: startAssetId, archived_2_9_r2: true }
    delete meta.shot_id
    await pb.collection('project_assets').update(a.id, { metadata: meta })
  }
  const row = await pb.collection('project_assets').getOne(startAssetId)
  const startMeta = {
    ...(row.metadata || {}),
    scene_id: sceneId,
    shot_id: shotId,
    panel_index: panelIndex >= 0 ? panelIndex : 1,
    sort_order: sortOrder,
    frame_role: 'start',
    character_ids: [CLAUDE_ID],
    character_names: ['CLAUDE'],
    shot_2_9_regen: 2,
    regen_mode: 'identity_led',
    master_in_tc: '00:11:000',
    master_out_tc: '00:15:000',
    continuity_from_regen_01_out: '00:08:000',
    dialogue_line: 'Moose… where are you, boy?',
    dialogue_in_tc: '00:11:800',
    dialogue_out_tc: '00:14:300',
    master_file: MASTER_FILE,
    master_asset_id: MASTER_ASSET,
    shot_2_8_context: SHOT_2_8_REF,
    extracted_tc: '00:08:000',
    claude_headshot_asset: CLAUDE_HEADSHOT_ASSET,
    claude_neutral_trailer_asset: CLAUDE_NEUTRAL_TRAILER_ASSET_DEFAULT,
    claude_headshot_priority: 1,
    likeness_ref_coordinator: LIKENESS_REF_COORDINATOR,
    likeness_ref_role: 'neutral_trailer_doorway_not_location',
    video_model: MODEL,
    video_aspect_ratio: ASPECT_RATIO,
    video_resolution: RESOLUTION,
    framing_note: 'medium_wide_pull_back',
    regen_01_reference_video: REGEN_01_APPROVED,
    pending_approval: true,
    canonical_2_9_regen_02: true,
    source:
      CONTINUITY_JPG.includes('regen-01-last-claude-start-frame')
        ? 'user_approved_regen01_last_claude_still'
        : CONTINUITY_JPG === REGEN01_LAST_JPG
          ? 'continuity_regen01_ut07_last_frame'
          : 'continuity_master_00-08-000',
    regen_note:
      'User-approved regen #1 end Claude still (cut 1). Not master 00:08 drift. Splice 00:11–00:15.'
  }
  await pb.collection('project_assets').update(startAssetId, { metadata: startMeta })
}

const { shot, panelIndex } = await ensureShot(SCENE_ID)
const SHOT = shot.id
const sortOrder = shot.sort_order ?? panelIndex

await patchShot({ sceneId: SCENE_ID, shotId: SHOT })

let startAssetId = process.env.SHOT_29_R2_START_ASSET?.trim() || ''
if (!startAssetId) {
  if (!existsSync(CONTINUITY_JPG)) {
    throw new Error(`Missing continuity start: ${CONTINUITY_JPG}`)
  }
  const uploaded = await uploadAsset({
    filePath: CONTINUITY_JPG,
    kind: 'storyboard',
    title: '2_9 R2 — approved start (regen #1 last Claude)',
    notes:
      'User-approved panel start — end of cut 1 / ut07. NOT master 00:08 drift or 00:10.5 scrub.',
    metadata: {
      scene_id: SCENE_ID,
      shot_id: SHOT,
      frame_role: 'start',
      shot_2_9_regen: 2,
      master_in_tc: '00:11:000',
      master_out_tc: '00:15:000',
      extracted_tc: '00:08:000',
      regen_01_out_tc: '00:08:000',
      pending_approval: true
    }
  })
  startAssetId = uploaded.id
  console.log('Uploaded storyboard start:', startAssetId)
}

if (
  !process.env.SHOT_29_R2_SKIP_REF_UPLOAD &&
  existsSync(REGEN01_LAST_JPG) &&
  startAssetId &&
  CONTINUITY_JPG !== REGEN01_LAST_JPG
) {
  const ref = await uploadAsset({
    filePath: REGEN01_LAST_JPG,
    kind: 'other',
    title: '2_9 R2 — regen #1 last frame ref',
    notes: 'Continuity still from approved ut07d8l419dj41v.',
    metadata: {
      shot_id: SHOT,
      scene_id: SCENE_ID,
      shot_2_9_regen: 2,
      regen_01_video: REGEN_01_APPROVED,
      frame_role: 'continuity_ref'
    }
  })
  console.log('Uploaded regen #1 last-frame ref:', ref.id)
}

await pinStart({
  sceneId: SCENE_ID,
  shotId: SHOT,
  panelIndex,
  sortOrder,
  startAssetId
})
console.log('Pinned storyboard start:', startAssetId)

if (process.env.AIFS_CONFIRM_VIDEO_QUEUE) {
  assertMayQueueAifsVideo()
  const claudeRef = {
    characterId: CLAUDE_ID,
    name: 'CLAUDE',
    imageUrl: `${BASE}/api/projects/${PID}/assets/${CLAUDE_HEADSHOT_ASSET}/media`
  }
  const body = {
    model: MODEL,
    aspectRatio: ASPECT_RATIO,
    resolution: RESOLUTION,
    projectId: PID,
    sceneId: SCENE_ID,
    shotId: SHOT,
    prompt: MOTION_IDENTITY_LED,
    negativePrompt: NEGATIVE_IDENTITY_LED,
    durationSeconds: DURATION,
    generateAudio: false,
    includeSpokenDialogue: false,
    characterReferences: [claudeRef],
    referenceImageUrls: [
      claudeRef.imageUrl,
      `${BASE}/api/projects/${PID}/assets/${CLAUDE_NEUTRAL_TRAILER_ASSET_DEFAULT}/media`,
      `${BASE}/api/projects/${PID}/assets/${REGEN_01_APPROVED}/media`,
      `${BASE}/api/projects/${PID}/assets/${startAssetId}/media`
    ],
    // HEADSHOT + neutral trailer first; then ut07; start plate last (scene continuity).
    frameImageUrl: `${BASE}/api/projects/${PID}/assets/${startAssetId}/media`
  }
  const jobRes = await fetch(`${BASE}/api/generate/video`, {
    method: 'POST',
    headers: { Authorization: bearer, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
  const jobText = await jobRes.text()
  if (!jobRes.ok) throw new Error(`video ${jobRes.status} ${jobText.slice(0, 400)}`)
  const job = JSON.parse(jobText)
  console.log('Queued video job:', job.jobId || job.id)
}

const panelUrl = studioPanelUrl(PID, SCENE_ID, SHOT)
const result = {
  regenMode: 'identity_led',
  cut: 2,
  projectId: PID,
  sceneId: SCENE_ID,
  shotId: SHOT,
  storyboardStartAssetId: startAssetId,
  masterAssetId: MASTER_ASSET,
  regen01Approved: REGEN_01_APPROVED,
  continuityStartPath: CONTINUITY_JPG,
  masterWindow: '00:11:000–00:15:000',
  continuityFromRegen1Out: '00:08:000',
  model: MODEL,
  aspectRatio: ASPECT_RATIO,
  resolution: RESOLUTION,
  durationSeconds: DURATION,
  videoJobId: null,
  status: 'pending_approval',
  panelUrl,
  storyboardUrl: `${BASE}/projects/${PID}/storyboard?scene=${SCENE_ID}`
}

console.log('\n--- Shot 2_9 regen #2 (cut 2 — pending approval) ---')
console.log(JSON.stringify(result, null, 2))
console.log('Panel:', panelUrl)
console.log('\nNo video job queued (credits protected) unless AIFS_CONFIRM_VIDEO_QUEUE=1.')