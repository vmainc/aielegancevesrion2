/**
 * Shot 2_9 regen #2 — generate new storyboard START still (visible in Studio panel).
 *
 *   node scripts/aifs-regen-2-9-r2-panel-start-still.mjs
 *
 * Does not queue video.
 */
import PocketBase from 'pocketbase'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { Blob } from 'node:buffer'

const ENV_PATH = '/Users/doughigson/dev/aielegance-main/.env'
const PID = 'if27sesu9gvxjrl'
const SCENE = 'uixmx3kb5vqouc0'
const SHOT = 'qp50drhycmoqt01'
const CLAUDE_ID = 'jqzzmzmdjpfrp57'
const HEADSHOT_PB = 'j1g87nql478qna0'
const NEUTRAL_PB = '2tizafugi499qq2'
const BASE = 'https://aifilmstud.io'
const MODEL = process.env.IMAGE_MODEL || 'nano-banana-2'

const PROJECT_STORE =
  process.env.AIFS_PROJECT_STORE ||
  '/Users/doughigson/Library/Application Support/Cursor/AgentStores/cursor_agent_stores/bc-b85d7ee9-3178-45aa-aa4c-72fd0c20d476/files'

const WALKING_MODE = /^(1|true|yes|walking)$/i.test(String(process.env.SHOT_29_R2_WALKING_START || ''))
const CONTINUITY_JPG =
  process.env.SHOT_29_R2_CONTINUITY ||
  (WALKING_MODE
    ? `${PROJECT_STORE}/media/shot-2-9-regen-02/r2-panel-start-lean-mediumwide.jpg`
    : `${PROJECT_STORE}/media/shot-2-9-regen-02/regen-01-last-claude-start-frame.jpg`)
const NEUTRAL_JPG =
  process.env.CLAUDE_NEUTRAL_TRAILER_REF ||
  `${PROJECT_STORE}/media/claude-neutral-trailer-reference.jpg`
const OUT_JPG =
  process.env.SHOT_29_R2_START_OUT ||
  (WALKING_MODE
    ? `${PROJECT_STORE}/media/shot-2-9-regen-02/r2-panel-start-walking-fullbody.jpg`
    : `${PROJECT_STORE}/media/shot-2-9-regen-02/r2-panel-start-lean-mediumwide.jpg`)

const LIKENESS_REF = 'assets/039f6997-d936-4fb0-a1c3-ef1f6568c026.jpg'
const PREV_START = process.env.SHOT_29_R2_SUPERSEDE || '3ix47dabquj2vgq'

const PROMPT = WALKING_MODE
  ? `Cast in this panel: CLAUDE only.
EXT. NIGHT woods path — photoreal STILL. Camera 10–15 feet back. Claude MID-STRIDE walking TOWARD camera on moonlit trail — FULL BODY head-to-toe visible, one foot forward mid-step, natural walking pose. Olive-tan button shirt, flashlight in one hand, walking stick in other if continuity shows it. Same woods/path/light as attached continuity frame.

Lean narrow jaw, wiry scraggly grey-dark beard (neutral trailer identity ref only). Mouth slightly open as if beginning to call. No moose/dog. 16:9 1080p. No text.`
  : `Cast in this panel: CLAUDE only.
EXT. NIGHT — photoreal cinematic STILL. Match the attached woods continuity frame: same moonlit path, trees, flashlight spill, olive-tan button work shirt — same night woods grammar as regen #1 end (timeline OUT 00:08 on master d457).

FRAMING: medium-wide — camera backed up so Claude occupies roughly upper-third to half frame height; woods and path visible; not a tight face close-up.

REPAINt Claude's head/face/beard to canonical likeness: lean narrow jaw, hollow cheeks, wiry scraggly thin grey-dark tangled whiskers matching messy dark-brown/grey hair (neutral trailer doorway ref — identity only, NOT doorway location or shotgun props from ref). NOT bushy white pillow beard, NOT puffy round Kris Kristofferson full-moon face.

Preserve continuity lighting and pose from woods plate; seamless photoreal blend. No moose, dog, or extra characters. 16:9, 1080p / 1922×1080 look. No subtitles, no text.`

const env = {}
for (const line of readFileSync(ENV_PATH, 'utf8').split('\n')) {
  const m = line.match(/^([^#=]+)=(.*)$/)
  if (m) env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '')
}

if (!existsSync(CONTINUITY_JPG)) throw new Error(`Missing continuity: ${CONTINUITY_JPG}`)
if (!existsSync(NEUTRAL_JPG)) throw new Error(`Missing neutral ref: ${NEUTRAL_JPG}`)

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

function localDataUrl (path) {
  return `data:image/jpeg;base64,${readFileSync(path).toString('base64')}`
}

const continuityData = localDataUrl(CONTINUITY_JPG)
const neutralData = localDataUrl(NEUTRAL_JPG)

async function generateStill () {
  console.log('Generating panel start still…', MODEL)
  const gen = await fetch(`${BASE}/api/generate/image`, {
    method: 'POST',
    headers: { Authorization: bearer, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: PROMPT,
      model: MODEL,
      aspectRatio: '16:9',
      purpose: 'video_start_frame',
      referenceImageUrl: continuityData,
      referenceImageUrls: [neutralData],
      continuityReferenceImageUrls: [continuityData]
    })
  })
  const genText = await gen.text()
  if (!gen.ok) throw new Error(`image gen ${gen.status} ${genText.slice(0, 500)}`)
  const genJson = JSON.parse(genText)
  const rawUrl =
    (genJson.urls || []).find((u) => typeof u === 'string' && u.trim()) || genJson.urls?.[0]?.url
  if (!rawUrl) throw new Error('no image URL in response')
  if (rawUrl.startsWith('data:image/')) {
    const m = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(rawUrl.replace(/\s/g, ''))
    if (!m) throw new Error('invalid data URL')
    return Buffer.from(m[2], 'base64')
  }
  const fetchUrl = rawUrl.startsWith('/api/') ? `${BASE}${rawUrl}` : rawUrl
  const imgRes = await fetch(fetchUrl, { headers: { Authorization: bearer } })
  if (!imgRes.ok) throw new Error(`fetch result ${imgRes.status}`)
  return Buffer.from(await imgRes.arrayBuffer())
}

const outBuf = await generateStill()
writeFileSync(OUT_JPG, outBuf)
console.log('Saved local:', OUT_JPG)

const metadata = {
  scene_id: SCENE,
  shot_id: SHOT,
  panel_index: panelIndex >= 0 ? panelIndex : 1,
  sort_order: sortOrder,
  frame_role: 'start',
  character_ids: [CLAUDE_ID],
  character_names: ['CLAUDE'],
  shot_2_9_regen: 2,
  regen_mode: 'identity_led',
  source: 'i2v_panel_start_regen',
  superseded_start: PREV_START,
  likeness_ref_coordinator: LIKENESS_REF,
  claude_headshot_asset: HEADSHOT_PB,
  claude_neutral_trailer_asset: NEUTRAL_PB,
  video_model: 'bytedance/seedance-2.5',
  video_aspect_ratio: '16:9',
  video_resolution: '1080p',
  framing_note: 'medium_wide_pull_back',
  master_in_tc: '00:11:000',
  master_out_tc: '00:15:000',
  continuity_from_regen_01_out: '00:08:000',
  pending_approval: true,
  canonical_2_9_regen_02: true,
  regen_note: WALKING_MODE
    ? 'Mid-stride full-body walk start for I2V — 10–15ft master'
    : 'Studio-visible start regen — lean/wiry likeness + medium-wide woods',
  image_model: MODEL
}

const fd = new FormData()
fd.append('file', new Blob([outBuf], { type: 'image/jpeg' }), 'r2-panel-start-lean-mediumwide.jpg')
fd.append('kind', 'storyboard')
fd.append(
  'title',
  WALKING_MODE
    ? '2_9 R2 — panel start (walking full-body · 10–15ft)'
    : '2_9 R2 — panel start (lean likeness · medium-wide woods)'
)
fd.append(
  'notes',
  'I2V storyboard start for qp50 — regenerated image for Studio panel; woods continuity from a45 + trailer likeness ref.'
)
fd.append('metadata', JSON.stringify(metadata))

const upload = await fetch(`${BASE}/api/projects/${PID}/assets/upload`, {
  method: 'POST',
  headers: { Authorization: bearer },
  body: fd
})
const uploadText = await upload.text()
if (!upload.ok) throw new Error(`upload ${upload.status} ${uploadText.slice(0, 400)}`)
const asset = JSON.parse(uploadText).asset
console.log('New storyboard start:', asset.id)

const archiveIds = new Set([PREV_START])
const allStarts = await pb.collection('project_assets').getFullList({
  filter: `project="${PID}" && kind="storyboard"`,
  batch: 200
})
for (const a of allStarts) {
  if (a.id === asset.id) continue
  if (a.metadata?.shot_id !== SHOT) continue
  if (a.metadata?.frame_role === 'end') continue
  const meta = {
    ...(a.metadata || {}),
    superseded_by: asset.id,
    archived_2_9_r2: true,
    superseded_reason: 'new i2v panel start still (lean + medium-wide)'
  }
  delete meta.shot_id
  await pb.collection('project_assets').update(a.id, { metadata: meta })
  archiveIds.add(a.id)
}
console.log('Archived starts:', [...archiveIds].join(', '))

const prefill = await fetch(
  `${BASE}/api/projects/${PID}/video-panel-prefill?sceneId=${SCENE}&shotId=${SHOT}&characterIds=${CLAUDE_ID}`,
  { headers: { Authorization: bearer } }
).then((r) => r.json())

const panelUrl = `${BASE}/tools/video-generation?projectId=${PID}&sceneId=${SCENE}&shotId=${SHOT}&characterIds=${CLAUDE_ID}`
const mediaUrl = `${BASE}/api/projects/${PID}/assets/${asset.id}/media`

console.log(
  JSON.stringify(
    {
      storyboardStartAssetId: asset.id,
      supersededStarts: [...archiveIds],
      localPath: OUT_JPG,
      prefillStartFrameUrl: prefill.startFrameUrl,
      prefillMatches: prefill.startFrameUrl?.includes(asset.id),
      panelUrl,
      playbackUrl: mediaUrl
    },
    null,
    2
  )
)