/**
 * Shot 2_9 regen #1 — face-lock v3: master composition + neutral trailer face/hair ref.
 *
 *   node scripts/aifs-regen-shot-2-9-start-claude-face-lock-v3.mjs
 *
 * Does not queue video.
 */
import PocketBase from 'pocketbase'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { Blob } from 'node:buffer'

const ENV_PATH = '/Users/doughigson/dev/aielegance-main/.env'
const PID = 'if27sesu9gvxjrl'
const SCENE = 'uixmx3kb5vqouc0'
const SHOT = 'bqvsgnb1a6tqdsj'
const SUPERSEDED_START_V2 = 'bpu7ydo0v7t11nz'
const CLAUDE_ID = 'jqzzmzmdjpfrp57'
const BASE = 'https://aifilmstud.io'
const MODEL = process.env.IMAGE_MODEL || 'nano-banana-2'

const PROJECT_STORE =
  process.env.AIFS_PROJECT_STORE ||
  '/Users/doughigson/Library/Application Support/Cursor/AgentStores/cursor_agent_stores/bc-b85d7ee9-3178-45aa-aa4c-72fd0c20d476/files'

const EXTRACTED_BASE =
  process.env.SHOT_29_EXTRACTED ||
  `${PROJECT_STORE}/media/shot-2-9-regen-01/extracted_base_00-05-000.jpg`
const NEUTRAL_FACE_LOCAL =
  process.env.CLAUDE_NEUTRAL_TRAILER_REF ||
  `${PROJECT_STORE}/media/claude-neutral-trailer-reference.jpg`
const OUT_JPG =
  process.env.SHOT_29_FACE_LOCK_OUT ||
  `${PROJECT_STORE}/media/shot-2-9-regen-01/start_frame_claude_face_lock_v3.jpg`
const BEFORE_JPG = EXTRACTED_BASE

const IMAGE_PROMPT = `Cast in this panel: CLAUDE only.
EXT. NIGHT — EXTERIOR ONLY. Photoreal cinematic STILL — match the attached master continuity frame EXACTLY: same camera height and lens, same body pose and blocking, same olive-grey/tan button work shirt (sandy tan work shirt from the master — NOT charcoal, NOT dark denim jacket from any portrait ref), same woods path, flashlight spill on dry tan leafless brush, moonlit lifted blacks, same background geometry.

REPLACE ONLY THE FACE and hair/beard using the neutral trailer identity reference: weathered elderly American man — neutral calm expression, messy dark-brown/grey mixed hair with grey at the temples, salt-and-pepper beard with visible brown (NOT solid white wizard bush, NOT Kris Kristofferson KK white bush), deep-set tired eyes, lived-in face — NOT country-icon square jaw, NOT a different actor. Do NOT copy clothing from the neutral trailer portrait — face and hair identity only.

ONE locked still, 16:9, 1080p look, no subtitles, no text, no caption burn-in.`

if (!existsSync(EXTRACTED_BASE)) {
  throw new Error(`Missing extracted base: ${EXTRACTED_BASE}`)
}
if (!existsSync(NEUTRAL_FACE_LOCAL)) {
  throw new Error(`Missing neutral trailer ref: ${NEUTRAL_FACE_LOCAL}`)
}

const env = {}
for (const line of readFileSync(ENV_PATH, 'utf8').split('\n')) {
  const m = line.match(/^([^#=]+)=(.*)$/)
  if (m) env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '')
}

const pb = new PocketBase(`${BASE}/pb`)
await pb.collection('_superusers').authWithPassword(
  env.POCKETBASE_ADMIN_EMAIL,
  env.POCKETBASE_ADMIN_PASSWORD
)
const proj = await pb.collection('creative_projects').getOne(PID)
const client = await pb.collection('users').impersonate(proj.owned_by, 3600)
const bearer = `Bearer ${client.authStore.token}`

const shotRow = await pb.collection('creative_shots').getOne(SHOT)
const shots = await pb.collection('creative_shots').getFullList({
  filter: `scene="${SCENE}"`,
  sort: 'sort_order'
})
const panelIndex = shots.findIndex((s) => s.id === SHOT)
const sortOrder = shotRow.sort_order ?? panelIndex

console.log('Before (master extract):', BEFORE_JPG)

function localDataUrl (path) {
  const buf = readFileSync(path)
  return `data:image/jpeg;base64,${buf.toString('base64')}`
}

const continuityData = localDataUrl(EXTRACTED_BASE)
const neutralFaceData = localDataUrl(NEUTRAL_FACE_LOCAL)
console.log('Neutral trailer ref:', NEUTRAL_FACE_LOCAL)

async function uploadProjectAsset ({ filePath, kind, title, notes, metadata }) {
  const buf = readFileSync(filePath)
  const fd = new FormData()
  fd.append('file', new Blob([buf], { type: 'image/jpeg' }), filePath.split('/').pop())
  fd.append('kind', kind)
  fd.append('title', title)
  fd.append('notes', notes)
  fd.append('metadata', JSON.stringify(metadata))
  const upload = await fetch(`${BASE}/api/projects/${PID}/assets/upload`, {
    method: 'POST',
    headers: { Authorization: bearer },
    body: fd
  })
  const uploadText = await upload.text()
  if (!upload.ok) throw new Error(`upload ${upload.status} ${uploadText.slice(0, 400)}`)
  return JSON.parse(uploadText).asset
}

const allAssets = await pb.collection('project_assets').getFullList({
  filter: `project="${PID}"`
})
let neutralRefAsset = allAssets.find(
  (a) =>
    a.metadata?.claude_neutral_trailer_ref === true ||
    /neutral.*trailer/i.test(a.title || '') ||
    a.metadata?.source === 'claude_neutral_trailer_ref'
)
if (!neutralRefAsset) {
  neutralRefAsset = await uploadProjectAsset({
    filePath: NEUTRAL_FACE_LOCAL,
    kind: 'other',
    title: 'Claude — neutral trailer full-body (face/hair identity)',
    notes:
      'User-approved neutral trailer reference — FACE and HAIR only for 2_9+; olive/tan shirt comes from storyboard master, not this ref.',
    metadata: {
      character_id: CLAUDE_ID,
      character_names: ['CLAUDE'],
      claude_neutral_trailer_ref: true,
      source: 'claude_neutral_trailer_ref',
      scene_id: SCENE,
      shot_2_9_regen: 1
    }
  })
  console.log('Uploaded neutral trailer ref:', neutralRefAsset.id)
} else {
  console.log('Reusing neutral trailer ref asset:', neutralRefAsset.id)
}

console.log('Generating face-lock v3 still…', MODEL)

const gen = await fetch(`${BASE}/api/generate/image`, {
  method: 'POST',
  headers: {
    Authorization: bearer,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    prompt: IMAGE_PROMPT,
    model: MODEL,
    aspectRatio: '16:9',
    referenceImageUrls: [continuityData, neutralFaceData],
    referenceImageUrl: continuityData,
    continuityReferenceImageUrls: [continuityData]
  })
})
const genText = await gen.text()
if (!gen.ok) throw new Error(`image gen ${gen.status} ${genText.slice(0, 400)}`)
const genJson = JSON.parse(genText)
const rawUrl = (genJson.urls || []).find((u) => typeof u === 'string' && u.trim())
  || genJson.urls?.[0]?.url
if (!rawUrl) throw new Error('no image URL in response')

let outBuf
if (rawUrl.startsWith('data:image/')) {
  const m = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(rawUrl.replace(/\s/g, ''))
  if (!m) throw new Error('invalid data URL from image gen')
  outBuf = Buffer.from(m[2], 'base64')
} else {
  const fetchUrl = rawUrl.startsWith('/api/') ? `${BASE}${rawUrl}` : rawUrl
  const imgRes = await fetch(fetchUrl, { headers: { Authorization: bearer } })
  if (!imgRes.ok) throw new Error(`fetch result ${imgRes.status}`)
  outBuf = Buffer.from(await imgRes.arrayBuffer())
}
writeFileSync(OUT_JPG, outBuf)
console.log('Saved:', OUT_JPG)

const metadata = {
  scene_id: SCENE,
  shot_id: SHOT,
  panel_index: panelIndex >= 0 ? panelIndex : 0,
  sort_order: sortOrder,
  frame_role: 'start',
  source: 'master_face_lock',
  character_ids: [CLAUDE_ID],
  character_names: ['CLAUDE'],
  regen_note:
    'Shot 2_9 regen #1 — neutral trailer face/hair on master extract @ 00:05 (minutes after woods regen)',
  shot_2_9_regen: 1,
  master_in_tc: '00:04:00',
  master_out_tc: '00:08:00',
  master_file: 'Shot_2_9_d457.mp4',
  extracted_tc: '00:05:000',
  claude_neutral_trailer_asset: neutralRefAsset.id,
  face_lock_version: 3,
  superseded_start: SUPERSEDED_START_V2,
  pending_approval: true,
  canonical_2_9_regen_01: true,
  model_id: MODEL
}

const title = '2_9 R1 — start (Claude face lock v3 · neutral trailer @ 00:05)'
const notes =
  'Synthetic Seedance start — composition + tan shirt from master frontal extract; face/hair from user neutral trailer ref.'

const fd = new FormData()
fd.append('file', new Blob([outBuf], { type: 'image/jpeg' }), 'start_frame_claude_face_lock_v3.jpg')
fd.append('kind', 'storyboard')
fd.append('title', title)
fd.append('notes', notes)
fd.append('metadata', JSON.stringify(metadata))
const upload = await fetch(`${BASE}/api/projects/${PID}/assets/upload`, {
  method: 'POST',
  headers: { Authorization: bearer },
  body: fd
})
const uploadText = await upload.text()
if (!upload.ok) throw new Error(`upload ${upload.status} ${uploadText.slice(0, 400)}`)
const asset = JSON.parse(uploadText).asset
console.log('New start asset:', asset?.id, asset?.title)

for (const id of [SUPERSEDED_START_V2]) {
  try {
    const row = await pb.collection('project_assets').getOne(id)
    const meta = { ...(row.metadata || {}), superseded_by: asset.id, archived_2_9_r1: true }
    delete meta.shot_id
    meta.superseded_reason = 'trailer face/hair v2 — superseded by neutral trailer face lock v3'
    await pb.collection('project_assets').update(id, { metadata: meta })
    console.log('Superseded old start:', id)
  } catch (e) {
    console.warn('skip old start', id, e?.message || e)
  }
}

const otherStarts = await pb.collection('project_assets').getFullList({
  filter: `project="${PID}" && kind="storyboard"`
})
for (const a of otherStarts) {
  if (a.id === asset.id) continue
  if (a.metadata?.shot_id !== SHOT) continue
  if (a.metadata?.frame_role === 'end') continue
  if (a.id === SUPERSEDED_START_V2) continue
  const meta = { ...(a.metadata || {}), superseded_by: asset.id, archived_2_9_r1: true }
  delete meta.shot_id
  await pb.collection('project_assets').update(a.id, { metadata: meta })
}

const panelUrl = `${BASE}/tools/video-generation?projectId=${PID}&sceneId=${SCENE}&shotId=${SHOT}`
const storyboardUrl = `${BASE}/projects/${PID}/storyboard?scene=${SCENE}`

console.log(
  JSON.stringify(
    {
      storyboardStartAssetId: asset.id,
      supersededStartAssetId: SUPERSEDED_START_V2,
      neutralTrailerRefAssetId: neutralRefAsset.id,
      beforePath: BEFORE_JPG,
      afterPath: OUT_JPG,
      panelUrl,
      storyboardUrl
    },
    null,
    2
  )
)