/**
 * Shot 2_9 regen #1 — face-lock v4: smaller in-perspective face, seamless blend (no cutout).
 *
 * Two-pass OpenRouter image edit on the master extract:
 *   1) Identity + scale-locked repaint on continuity
 *   2) Full-frame refine vs v3-style paste artifacts
 *
 *   node scripts/aifs-regen-shot-2-9-start-claude-face-lock-v4.mjs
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
const SUPERSEDED_START_V3 = '04fynefoz1vrdr2'
const CLAUDE_ID = 'jqzzmzmdjpfrp57'
const BASE = 'https://aifilmstud.io'
const MODEL = process.env.IMAGE_MODEL || 'nano-banana-2'
const REFINE_MODEL = process.env.IMAGE_REFINE_MODEL || MODEL
/** Pass 2 often drifts props; default off — set SHOT_29_V4_REFINE_PASS=1 to enable. */
const REFINE_PASS = /^(1|true|yes)$/i.test(String(process.env.SHOT_29_V4_REFINE_PASS || ''))

const PROJECT_STORE =
  process.env.AIFS_PROJECT_STORE ||
  '/Users/doughigson/Library/Application Support/Cursor/AgentStores/cursor_agent_stores/bc-b85d7ee9-3178-45aa-aa4c-72fd0c20d476/files'

const EXTRACTED_BASE =
  process.env.SHOT_29_EXTRACTED ||
  `${PROJECT_STORE}/media/shot-2-9-regen-01/extracted_base_00-05-000.jpg`
const NEUTRAL_FACE_FULL =
  process.env.CLAUDE_NEUTRAL_TRAILER_REF ||
  `${PROJECT_STORE}/media/claude-neutral-trailer-reference.jpg`
const NEUTRAL_FACE_CROP =
  process.env.CLAUDE_NEUTRAL_FACE_CROP ||
  `${PROJECT_STORE}/media/shot-2-9-regen-01/claude_neutral_trailer_face_crop.jpg`
const USE_FACE_CROP = /^(1|true|yes)$/i.test(String(process.env.SHOT_29_USE_FACE_CROP || ''))
const NEUTRAL_FACE_LOCAL =
  process.env.CLAUDE_NEUTRAL_TRAILER_IDENTITY ||
  (USE_FACE_CROP && existsSync(NEUTRAL_FACE_CROP) ? NEUTRAL_FACE_CROP : NEUTRAL_FACE_FULL)
const PRIOR_V3_LOCAL =
  process.env.SHOT_29_FACE_LOCK_V3 ||
  `${PROJECT_STORE}/media/shot-2-9-regen-01/start_frame_claude_face_lock_v3.jpg`
const OUT_JPG =
  process.env.SHOT_29_FACE_LOCK_OUT ||
  `${PROJECT_STORE}/media/shot-2-9-regen-01/start_frame_claude_face_lock_v4.jpg`
const BEFORE_JPG = EXTRACTED_BASE
const COMPARE_V3 = PRIOR_V3_LOCAL

const PASS1_PROMPT = `Cast in this panel: CLAUDE only.
EXT. NIGHT — EXTERIOR ONLY. Photoreal cinematic STILL — match the attached master continuity frame EXACTLY: same camera height and lens, same body pose and blocking, same olive-grey/tan button work shirt (sandy tan work shirt from the master — NOT charcoal, NOT dark denim jacket from any portrait ref), same woods path, flashlight spill on dry tan leafless brush, moonlit lifted blacks, same background geometry.

REPAINt (inpaint) ONLY the head skin, hair, and beard inside the existing head silhouette from the continuity frame. HEAD SCALE IS CRITICAL: the face must be the SAME SIZE and perspective as the continuity frame's head — medium-long shot, head roughly 12–15% of frame height; do NOT enlarge toward a close-up portrait. The neutral trailer reference is identity (eyes, beard color mix, hair texture) only — never copy its framing, scale, or clothing.

Identity: weathered elderly American man — neutral calm expression, messy dark-brown/grey mixed hair with grey at temples, salt-and-pepper beard with visible brown (NOT solid white wizard bush, NOT Kris Kristofferson KK white bush), deep-set tired eyes — NOT country-icon square jaw, NOT a different actor.

Blend: seamless photoreal skin at hairline, temples, jaw, and collar — soft feathered transition into the tan shirt; zero sticker edges, zero hard oval mask, zero pasted cutout look.

Do NOT add shotgun, rifle, or any prop not visible in the continuity frame. Hands and props must match continuity exactly.

ONE locked still, 16:9, 1080p look, no subtitles, no text, no caption burn-in.`

const PASS2_PROMPT = `Cast in this panel: CLAUDE only.
FULL-FRAME PHOTOREAL REFINE of the attached draft still — pixel-lock body pose, arms, hands, flashlight, shirt, jeans, path, and background to the continuity master; do NOT add or remove objects (NO shotgun, NO rifle, NO new props).

Fix only the head region if needed: shrink any oversized face to match the continuity master head scale (same distance as master @ 00:05 — not a big pasted portrait head). Reblend hair and beard edges with soft feathering into neck and shirt collar. Match lighting direction from the continuity reference.

Face identity from neutral trailer ref when attached: salt-and-pepper beard with brown, messy dark-brown/grey hair, neutral calm elderly American — NOT KK white bush, NOT a different actor. Olive/tan work shirt stays from the frame — never from the portrait ref.

No cutout, no sticker, no compositing halo. ONE 16:9 still.`

if (!existsSync(EXTRACTED_BASE)) {
  throw new Error(`Missing extracted base: ${EXTRACTED_BASE}`)
}
if (!existsSync(NEUTRAL_FACE_FULL)) {
  throw new Error(`Missing neutral trailer ref: ${NEUTRAL_FACE_FULL}`)
}
if (!existsSync(NEUTRAL_FACE_LOCAL)) {
  throw new Error(`Missing identity ref: ${NEUTRAL_FACE_LOCAL}`)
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
console.log('Compare v3 (superseded):', COMPARE_V3)

function localDataUrl (path) {
  const buf = readFileSync(path)
  return `data:image/jpeg;base64,${buf.toString('base64')}`
}

const continuityData = localDataUrl(EXTRACTED_BASE)
const neutralFaceData = localDataUrl(NEUTRAL_FACE_LOCAL)
console.log('Identity ref (gen):', NEUTRAL_FACE_LOCAL)
console.log('Neutral trailer full:', NEUTRAL_FACE_FULL)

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

async function generateStill ({
  prompt,
  model,
  referenceImageUrl,
  referenceImageUrls,
  continuityReferenceImageUrls,
  label
}) {
  console.log(`Generating ${label}…`, model)
  const gen = await fetch(`${BASE}/api/generate/image`, {
    method: 'POST',
    headers: {
      Authorization: bearer,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      prompt,
      model,
      aspectRatio: '16:9',
      purpose: 'video_start_frame',
      referenceImageUrl,
      referenceImageUrls,
      continuityReferenceImageUrls
    })
  })
  const genText = await gen.text()
  if (!gen.ok) throw new Error(`${label} image gen ${gen.status} ${genText.slice(0, 400)}`)
  const genJson = JSON.parse(genText)
  const rawUrl = (genJson.urls || []).find((u) => typeof u === 'string' && u.trim())
    || genJson.urls?.[0]?.url
  if (!rawUrl) throw new Error(`no image URL in ${label} response`)

  if (rawUrl.startsWith('data:image/')) {
    const m = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(rawUrl.replace(/\s/g, ''))
    if (!m) throw new Error(`invalid data URL from ${label}`)
    return Buffer.from(m[2], 'base64')
  }
  const fetchUrl = rawUrl.startsWith('/api/') ? `${BASE}${rawUrl}` : rawUrl
  const imgRes = await fetch(fetchUrl, { headers: { Authorization: bearer } })
  if (!imgRes.ok) throw new Error(`fetch ${label} result ${imgRes.status}`)
  return Buffer.from(await imgRes.arrayBuffer())
}

const pass1Buf = await generateStill({
  prompt: PASS1_PROMPT,
  model: MODEL,
  referenceImageUrl: continuityData,
  referenceImageUrls: [neutralFaceData],
  continuityReferenceImageUrls: [continuityData],
  label: 'face-lock v4 pass 1 (scale + inpaint)'
})

const pass1Data = `data:image/jpeg;base64,${pass1Buf.toString('base64')}`

let outBuf = pass1Buf
if (REFINE_PASS) {
  outBuf = await generateStill({
    prompt: PASS2_PROMPT,
    model: REFINE_MODEL,
    referenceImageUrl: pass1Data,
    referenceImageUrls: [neutralFaceData],
    continuityReferenceImageUrls: [continuityData],
    label: 'face-lock v4 pass 2 (full-frame refine)'
  })
} else {
  console.log('Skipping pass 2 (set SHOT_29_V4_REFINE_PASS=1 to enable)')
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
    'Shot 2_9 regen #1 — v4 neutral face inpaint @ 00:05: corrected head scale + feathered blend (replaces v3 cutout)',
  shot_2_9_regen: 1,
  master_in_tc: '00:04:00',
  master_out_tc: '00:08:00',
  master_file: 'Shot_2_9_d457.mp4',
  extracted_tc: '00:05:000',
  claude_neutral_trailer_asset: neutralRefAsset.id,
  face_lock_version: 4,
  superseded_start: SUPERSEDED_START_V3,
  pending_approval: true,
  canonical_2_9_regen_01: true,
  model_id: MODEL,
  refine_model_id: REFINE_MODEL,
  generation_passes: REFINE_PASS ? 2 : 1
}

const title = '2_9 R1 — start (Claude face lock v4 · scale + blend @ 00:05)'
const notes =
  'Synthetic Seedance start — master composition from extract; neutral trailer identity inpainted at master head scale (not portrait paste).'

const fd = new FormData()
fd.append('file', new Blob([outBuf], { type: 'image/jpeg' }), 'start_frame_claude_face_lock_v4.jpg')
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

for (const id of [SUPERSEDED_START_V3]) {
  try {
    const row = await pb.collection('project_assets').getOne(id)
    const meta = { ...(row.metadata || {}), superseded_by: asset.id, archived_2_9_r1: true }
    delete meta.shot_id
    meta.superseded_reason =
      'v3 oversized/cutout head — superseded by v4 scale + feathered blend face lock'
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
  if (a.id === SUPERSEDED_START_V3) continue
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
      supersededStartAssetId: SUPERSEDED_START_V3,
      neutralTrailerRefAssetId: neutralRefAsset.id,
      beforePath: BEFORE_JPG,
      compareV3Path: COMPARE_V3,
      afterPath: OUT_JPG,
      panelUrl,
      storyboardUrl
    },
    null,
    2
  )
)