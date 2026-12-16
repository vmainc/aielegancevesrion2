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
const SHOT_TITLE = '2_9 — Regen #2 off-screen call (00:10–00:14)'
const SHOT_ID_PIN = (process.env.SHOT_29_R2_SHOT || '').trim()
const MASTER_FILE = 'Shot_2_9_d457.mp4'
const MASTER_ASSET = 'rwfc0q2eyxqgqi6'
const REGEN_01_APPROVED = 'ut07d8l419dj41v'

const PROJECT_STORE =
  process.env.AIFS_PROJECT_STORE ||
  '/Users/doughigson/Library/Application Support/Cursor/AgentStores/cursor_agent_stores/bc-b85d7ee9-3178-45aa-aa4c-72fd0c20d476/files'

const ANCHOR_JPG =
  process.env.SHOT_29_R2_ANCHOR ||
  `${PROJECT_STORE}/media/shot-2-9-regen-02/anchor_00-10-500.jpg`

const MOTION_IDENTITY_LED = `Exactly 4 seconds. Cast in this panel: CLAUDE.
EXT. NIGHT — EXTERIOR ONLY. Photoreal cinematic ONE locked continuous shot — BACKGROUND LOCK: same night woods path, brush, moonlit lifted blacks, flashlight spill on dry tan leafless ground as the master plate / start frame (Shot_2_9_d457 @ ~00:10:500). Do NOT invent a new location, sky, or set; preserve background pixels and lighting — regenerate CLAUDE the performer only.

Claude seen mostly FROM BEHIND or three-quarter back: steady walk down the trail, flashlight in left hand sweeping left-right across the path, shotgun low in right hand. He calls for his dog off-screen — tired, searching call (master syncs dialogue in the NLE). Natural mouth/shoulder motion; he does NOT need to turn to face camera; match master blocking. Canonical Claude from bible HEADSHOT MAIN + neutral trailer (wardrobe/hair if glimpsed) — olive-grey/tan button work shirt (sandy tan, NOT charcoal), salt-and-pepper beard with brown when visible (NOT Kris Kristofferson KK, NOT solid white bush beard). No dog, no moose, no raptor in frame — voice calls off-screen dog only.

Master splice IN 00:10:500 OUT 00:14:500 on Shot_2_9_d457 — silent picture; keep master dialogue audio in the NLE. 24fps. 1080p 16:9. No subtitles.`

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

if (process.env.AIFS_CONFIRM_VIDEO_QUEUE && !existsSync(ANCHOR_JPG)) {
  throw new Error(`Missing anchor frame: ${ANCHOR_JPG}`)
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
      'Cut 2 — Claude calls Moose ("where are you, boy") on Shot_2_9_d457. Replace 00:10:500–00:14:500. Seedance 2.5 · 4s · silent gen.',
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
      title: '2_9 — Regen #2 off-screen call (00:10–00:14)',
      description:
        'Cut 2 on Shot_2_9_d457 — Claude calls off-screen dog (master line). Panel: CLAUDE cast only. Seedance 4s silent.',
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
    master_in_tc: '00:10:500',
    master_out_tc: '00:14:500',
    dialogue_line: 'Moose… where are you, boy?',
    dialogue_in_tc: '00:11:800',
    dialogue_out_tc: '00:14:300',
    master_file: MASTER_FILE,
    master_asset_id: MASTER_ASSET,
    extracted_tc: '00:10:500',
    claude_headshot_asset: CLAUDE_HEADSHOT_ASSET,
    claude_neutral_trailer_asset: CLAUDE_NEUTRAL_TRAILER_ASSET_DEFAULT,
    regen_01_reference_video: REGEN_01_APPROVED,
    pending_approval: true,
    canonical_2_9_regen_02: true,
    source: 'master_extract_00-10-500',
    regen_note:
      'Shot 2_9 regen #2 — from-behind moose call; BG lock extract @ 00:10:500 (not v4 facing still)'
  }
  await pb.collection('project_assets').update(startAssetId, { metadata: startMeta })
}

const { shot, panelIndex } = await ensureShot(SCENE_ID)
const SHOT = shot.id
const sortOrder = shot.sort_order ?? panelIndex

await patchShot({ sceneId: SCENE_ID, shotId: SHOT })

let startAssetId = process.env.SHOT_29_R2_START_ASSET?.trim()
if (!startAssetId) {
  if (!existsSync(ANCHOR_JPG)) {
    throw new Error(`Missing anchor: ${ANCHOR_JPG}`)
  }
  const uploaded = await uploadAsset({
    filePath: ANCHOR_JPG,
    kind: 'storyboard',
    title: '2_9 R2 — anchor start (00:10:500)',
    notes: 'From-behind moose-call window — BG/camera lock for identity-led regen #2.',
    metadata: {
      scene_id: SCENE_ID,
      shot_id: SHOT,
      frame_role: 'start',
      shot_2_9_regen: 2,
      master_in_tc: '00:10:500',
      master_out_tc: '00:14:500',
      extracted_tc: '00:10:500',
      pending_approval: true
    }
  })
  startAssetId = uploaded.id
  console.log('Uploaded storyboard start:', startAssetId)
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
  anchorPath: ANCHOR_JPG,
  masterWindow: '00:10:500–00:14:500',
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