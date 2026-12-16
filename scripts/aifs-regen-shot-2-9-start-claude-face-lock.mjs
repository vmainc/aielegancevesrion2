/**
 * Shot 2_9 regen #1 — synthetic start frame: master composition + bible Claude face.
 *
 *   node scripts/aifs-regen-shot-2-9-start-claude-face-lock.mjs
 *
 * Does not queue video.
 */
import PocketBase from 'pocketbase'
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'fs'
import { Blob } from 'node:buffer'

const ENV_PATH = '/Users/doughigson/dev/aielegance-main/.env'
const PID = 'if27sesu9gvxjrl'
const SCENE = 'uixmx3kb5vqouc0'
const SHOT = 'bqvsgnb1a6tqdsj'
const OLD_START = '4pfow584a64ay8a'
const CLAUDE_ID = 'jqzzmzmdjpfrp57'
const CLAUDE_HEADSHOT_ASSET = 'j1g87nql478qna0'
const BASE = 'https://aifilmstud.io'
const MODEL = process.env.IMAGE_MODEL || 'nano-banana-2'

const PROJECT_STORE =
  process.env.AIFS_PROJECT_STORE ||
  '/Users/doughigson/Library/Application Support/Cursor/AgentStores/cursor_agent_stores/bc-b85d7ee9-3178-45aa-aa4c-72fd0c20d476/files'

const EXTRACTED_BASE =
  process.env.SHOT_29_EXTRACTED ||
  `${PROJECT_STORE}/media/shot-2-9-regen-01/extracted_5s.jpg`
const BIBLE_FACE_LOCAL =
  process.env.CLAUDE_BIBLE_FACE ||
  `${PROJECT_STORE}/media/claude-headshot-main-face-closeup.jpg`
const OUT_JPG =
  process.env.SHOT_29_FACE_LOCK_OUT ||
  `${PROJECT_STORE}/media/shot-2-9-regen-01/start_frame_claude_face_lock.jpg`
const BEFORE_JPG =
  `${PROJECT_STORE}/media/shot-2-9-regen-01/extracted_base_00-05-000.jpg`

const IMAGE_PROMPT = `Cast in this panel: CLAUDE only.
EXT. NIGHT — EXTERIOR ONLY. Photoreal cinematic STILL — match the attached master continuity frame EXACTLY: same camera height and lens, same body pose and blocking, same olive-grey/tan button work shirt (sandy tan, NOT charcoal), same woods path, flashlight spill on dry tan leafless brush, moonlit lifted blacks, same background geometry.

REPLACE ONLY THE FACE and hair/beard identity using the bible headshot reference: weathered elderly American man — wild grey wispy hair, salt-and-pepper beard with visible brown in the beard (NOT solid white wizard bush), deep-set eyes — NOT Kris Kristofferson, NOT country-icon square jaw, NOT a different actor.

ONE locked still, 16:9, 1080p look, no subtitles, no text, no caption burn-in.`

if (!existsSync(EXTRACTED_BASE)) {
  throw new Error(`Missing extracted base: ${EXTRACTED_BASE}`)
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

copyFileSync(EXTRACTED_BASE, BEFORE_JPG)
console.log('Before (master extract):', BEFORE_JPG)

function mediaUrl (assetId) {
  return `${BASE}/api/projects/${PID}/assets/${assetId}/media`
}

async function fetchAsDataUrl (url) {
  const res = await fetch(url, { headers: { Authorization: bearer } })
  if (!res.ok) throw new Error(`download ${url} → ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  const ct = (res.headers.get('content-type') || 'image/jpeg').split(';')[0].trim()
  return `data:${ct};base64,${buf.toString('base64')}`
}

function localDataUrl (path) {
  const buf = readFileSync(path)
  return `data:image/jpeg;base64,${buf.toString('base64')}`
}

const continuityData = localDataUrl(EXTRACTED_BASE)
let claudeData
try {
  claudeData = await fetchAsDataUrl(mediaUrl(CLAUDE_HEADSHOT_ASSET))
  console.log('Claude bible ref from PB asset:', CLAUDE_HEADSHOT_ASSET)
} catch (e) {
  if (!existsSync(BIBLE_FACE_LOCAL)) throw e
  claudeData = localDataUrl(BIBLE_FACE_LOCAL)
  console.log('Claude bible ref from local:', BIBLE_FACE_LOCAL)
}

console.log('Generating face-lock still…', MODEL)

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
    referenceImageUrls: [continuityData, claudeData],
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
  regen_note: 'Shot 2_9 regen #1 — bible face on master extract @ 00:05',
  shot_2_9_regen: 1,
  master_in_tc: '00:04:00',
  master_out_tc: '00:08:00',
  master_file: 'Shot_2_9_d457.mp4',
  extracted_tc: '00:05:000',
  claude_headshot_asset: CLAUDE_HEADSHOT_ASSET,
  superseded_start: OLD_START,
  pending_approval: true,
  canonical_2_9_regen_01: true,
  model_id: MODEL
}

const title = '2_9 R1 — start (Claude face lock @ 00:05 master)'
const notes =
  'Synthetic Seedance start — composition from master frontal extract; identity from bible HEADSHOT MAIN.'

const fd = new FormData()
fd.append('file', new Blob([outBuf], { type: 'image/jpeg' }), 'start_frame_claude_face_lock.jpg')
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

for (const id of [OLD_START]) {
  try {
    const row = await pb.collection('project_assets').getOne(id)
    const meta = { ...(row.metadata || {}), superseded_by: asset.id, archived_2_9_r1: true }
    delete meta.shot_id
    meta.superseded_reason = 'anchor from-behind — wrong seed for frontal regen; use face-lock still'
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
  if (a.id === OLD_START) continue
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
      supersededStartAssetId: OLD_START,
      beforePath: BEFORE_JPG,
      afterPath: OUT_JPG,
      panelUrl,
      storyboardUrl
    },
    null,
    2
  )
)