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
const DURATION = 4
const CLAUDE_ID = 'jqzzmzmdjpfrp57'
const CLAUDE_HEADSHOT_ASSET = 'j1g87nql478qna0'
const CLAUDE_NEUTRAL_TRAILER_ASSET_DEFAULT = '2tizafugi499qq2'
const SCENE_ID = 'uixmx3kb5vqouc0'
const SHOT_TITLE = '2_9 — Regen #2 off-screen call (00:11–00:15)'
const SHOT_2_8_REF = 'Shot_2_8_a430.mp4'
const SHOT_ID_PIN = (process.env.SHOT_29_R2_SHOT || '').trim()
const MASTER_FILE = 'Shot_2_9_d457.mp4'
const MASTER_ASSET = 'rwfc0q2eyxqgqi6'
const REGEN_01_APPROVED = 'ut07d8l419dj41v'

const PROJECT_STORE =
  process.env.AIFS_PROJECT_STORE ||
  '/Users/doughigson/Library/Application Support/Cursor/AgentStores/cursor_agent_stores/bc-b85d7ee9-3178-45aa-aa4c-72fd0c20d476/files'

const CONTINUITY_JPG =
  process.env.SHOT_29_R2_ANCHOR ||
  `${PROJECT_STORE}/media/shot-2-9-regen-02/continuity_master_00-08-000.jpg`
const REGEN01_LAST_JPG =
  process.env.SHOT_29_R2_REGEN01_LAST ||
  `${PROJECT_STORE}/media/shot-2-9-regen-02/continuity_regen01_last_frame.jpg`

const MOTION_IDENTITY_LED = `Exactly 4 seconds. Cast in this panel: CLAUDE.
EXT. NIGHT — EXTERIOR ONLY. Photoreal cinematic ONE locked continuous shot — BACKGROUND LOCK: same night woods, path, and light as the start frame (continuity from regen #1 OUT @ master 00:08:000 on Shot_2_9_d457). Do NOT invent a new location or cut to the mid-scrub bush plate; preserve camera/framing evolution from the approved facing beat into the walk/call.

Start from the regen #1 end state (canonical Claude face/olive-tan work shirt @ ~00:08). Over the clip: natural turn away and walk down the path, flashlight in left hand sweeping the ground, shotgun low in right hand — toward the off-screen dog call (master dialogue syncs in the NLE). Match Shot 2_8 → 2_9 story continuity (searching woods night; no dog on screen in this window). Canonical identity: bible HEADSHOT MAIN + neutral trailer + approved regen #1 video reference — salt-and-pepper beard with brown (NOT KK, NOT solid white bush), sandy tan shirt (NOT charcoal).

No dog, moose, or raptor visible in frame — off-screen call only.

Master splice IN 00:11:000 OUT 00:15:000 on Shot_2_9_d457 — silent picture; keep master audio in the NLE. 24fps. 1080p 16:9. No subtitles.`

const NEGATIVE_IDENTITY_LED = [
  'Kris Kristofferson likeness',
  'Kris Kristofferson',
  'KK face',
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
  'extra characters',
  'moose',
  'dog',
  'bloodhound',
  'raptor'
].join(', ')

const env = {}
for (const line of readFileSync(ENV_PATH, 'utf8').split('\n')) {
  const m = line.match(/^([^#=]+)=(.*)$/)
  if (m) env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '')
}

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
      title: '2_9 — Regen #2 off-screen call (00:11–00:15)',
      description:
        'Cut 2 — continuity from regen #1 @ 00:08; splice 00:11–00:15. Panel: CLAUDE only. Seedance 4s silent.',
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
    regen_01_reference_video: REGEN_01_APPROVED,
    pending_approval: true,
    canonical_2_9_regen_02: true,
    source: 'continuity_regen01_out_master_00-08',
    regen_note:
      'Shot 2_9 regen #2 — panel start = regen #1 OUT @ master 00:08 (not 00:10.5 bush plate); splice 00:11–00:15'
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
    title: '2_9 R2 — continuity start (regen #1 OUT @ 00:08)',
    notes:
      'Identity-led start — master 00:08:000 after regen #1 facing beat; NOT mid-scrub 00:10.5 plate.',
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

if (existsSync(REGEN01_LAST_JPG)) {
  const ref = await uploadAsset({
    filePath: REGEN01_LAST_JPG,
    kind: 'other',
    title: '2_9 R2 — regen #1 last frame ref',
    notes: 'Optional continuity still from approved ut07d8l419dj41v.',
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
    aspectRatio: '16:9',
    resolution: '1080p',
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