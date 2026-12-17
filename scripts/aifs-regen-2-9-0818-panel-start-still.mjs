/**
 * Shot 2_9 regen 08–18 — woods I2V panel START still (Studio thumbnail).
 *   node scripts/aifs-regen-2-9-0818-panel-start-still.mjs
 */
import PocketBase from 'pocketbase'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { dirname } from 'path'
import { Blob } from 'node:buffer'

const ENV_PATH = '/Users/doughigson/dev/aielegance-main/.env'
const PID = 'if27sesu9gvxjrl'
const SCENE = 'uixmx3kb5vqouc0'
const SHOT = 'cumv24sd3ip51bx'
const CLAUDE_ID = 'jqzzmzmdjpfrp57'
const HEADSHOT_PB = 'j1g87nql478qna0'
const NEUTRAL_PB = '2tizafugi499qq2'
const BASE = 'https://aifilmstud.io'
const MODEL = process.env.IMAGE_MODEL || 'nano-banana-2'

const PROJECT_STORE =
  process.env.AIFS_PROJECT_STORE ||
  '/Users/doughigson/Library/Application Support/Cursor/AgentStores/cursor_agent_stores/bc-b85d7ee9-3178-45aa-aa4c-72fd0c20d476/files'

const LIKENESS_COORDINATOR = 'assets/23a6297e-6d50-4246-964f-00eaa79a6236.jpg'
const LIKENESS_COORDINATOR_PATH = `${PROJECT_STORE}/${LIKENESS_COORDINATOR}`

const VERSION = (process.env.SHOT_29_0818_START_VERSION || 'v2-lean').trim()
const FACE_LOCK = /^(1|true|yes|face)$/i.test(String(process.env.SHOT_29_0818_FACE_LOCK ?? '1'))
const CONTINUITY_JPG =
  process.env.SHOT_29_0818_CONTINUITY ||
  `${PROJECT_STORE}/media/shot-2-9-regen-08-18/ut07-last-frame-extract.jpg`
const HEADSHOT_JPG =
  process.env.SHOT_29_0818_HEADSHOT_LOCAL ||
  `${PROJECT_STORE}/media/claude-headshot-main-face-closeup.jpg`
const NEUTRAL_FACE_CROP =
  `${PROJECT_STORE}/media/shot-2-9-regen-01/claude_neutral_trailer_face_crop.jpg`
const OUT_JPG =
  process.env.SHOT_29_0818_START_OUT ||
  `${PROJECT_STORE}/media/shot-2-9-regen-08-18/panel-start-woods-walk-${VERSION}.jpg`
const SUPERSEDE = (process.env.SHOT_29_0818_SUPERSEDE || 'ph9gs9h5dfchd7b,gc1sr8jni24t8ka')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

const PROMPT_GENERIC = `Cast in this panel: CLAUDE only.
EXT. NIGHT — OUTDOOR WOODS ONLY. Photoreal cinematic STILL for image-to-video.

LOCK ENVIRONMENT from the attached WOODS continuity frame only: moonlit forest path, dry leafless brush, flashlight beam on path — same as master Shot_2_9_d457 @ 00:08:000 after regen #1 OUT. NO trailer interior, NO doorway, NO porch, NO cabin wall, NO shotgun/rifle props, NO vehicle.

FRAMING: camera 10–15 feet back on the path — FULL BODY head-to-toe, Claude MID-STRIDE walking toward camera (one foot forward), olive-tan / sandy button work shirt (NOT charcoal trailer denim), jeans, flashlight in hand, walking stick OK if continuity shows it.

FACE/BEARD from identity refs ONLY (ignore any background in identity refs): lean narrow jaw, hollow cheeks, wiry scraggly thin grey-dark tangled beard (NOT bushy white pillow beard, NOT puffy round full-moon face).

16:9, 1080p cinematic still. No text, no subtitles, no moose, no dog.

NEGATIVE (avoid): Kris Kristofferson, KK face, bushy white pillow beard, thick solid white wizard beard, puffy round cheeks, full moon fat face, trailer doorway, interior wall, porch.`

const PROMPT_FACE_LOCK = `Cast in this panel: CLAUDE only.
EXT. NIGHT — OUTDOOR WOODS ONLY. Photoreal cinematic STILL — pixel-lock the attached continuity frame: same camera distance (10–15 ft), full-body mid-stride walk on moonlit path, olive-tan sandy button work shirt (NOT charcoal denim), jeans, boots, flashlight beam, background trees/brush. Do NOT change body pose, legs, hands, or environment geometry.

INPAINT ONLY head skin, hair, and beard inside the existing head silhouette. FACE IDENTITY from HEADSHOT MAIN reference (first ref): lean narrow jaw, hollow cheeks, wiry scraggly thin grey-dark tangled beard matching messy dark-brown/grey hair — NOT bushy white pillow beard, NOT puffy round Kris Kristofferson full-moon face. Neutral trailer ref is face/hair only — ignore its doorway background and dark denim.

Seamless photoreal blend at hairline, temples, jaw, collar. 16:9 1080p. No subtitles.

NEGATIVE: KK likeness, bushy white beard, fat round face, trailer interior, pasted portrait cutout, oversized head scale.`

const PROMPT = FACE_LOCK ? PROMPT_FACE_LOCK : PROMPT_GENERIC

const env = {}
for (const line of readFileSync(ENV_PATH, 'utf8').split('\n')) {
  const m = line.match(/^([^#=]+)=(.*)$/)
  if (m) env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '')
}

if (!existsSync(CONTINUITY_JPG)) throw new Error(`Missing continuity: ${CONTINUITY_JPG}`)
mkdirSync(dirname(OUT_JPG), { recursive: true })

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
/** Character refs only — HEADSHOT first for face lock (never put woods plate here). */
const identityUrls = []
if (existsSync(HEADSHOT_JPG)) identityUrls.push(localDataUrl(HEADSHOT_JPG))
identityUrls.push(`${BASE}/api/projects/${PID}/assets/${HEADSHOT_PB}/media`)
if (existsSync(NEUTRAL_FACE_CROP)) identityUrls.push(localDataUrl(NEUTRAL_FACE_CROP))
else identityUrls.push(`${BASE}/api/projects/${PID}/assets/${NEUTRAL_PB}/media`)
if (existsSync(LIKENESS_COORDINATOR_PATH)) {
  identityUrls.push(localDataUrl(LIKENESS_COORDINATOR_PATH))
  console.log('Using coordinator likeness:', LIKENESS_COORDINATOR_PATH)
}

async function generateStill () {
  console.log('Generating 08–18 woods panel start…', MODEL)
  const gen = await fetch(`${BASE}/api/generate/image`, {
    method: 'POST',
    headers: { Authorization: bearer, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt: PROMPT,
      model: MODEL,
      aspectRatio: '16:9',
      purpose: 'video_start_frame',
      referenceImageUrls: identityUrls,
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
  shot_2_9_regen: '08-18',
  regen_mode: 'identity_led',
  source: 'i2v_woods_panel_start_regen',
  superseded_starts: [...SUPERSEDE],
  start_version: VERSION,
  face_lock: FACE_LOCK,
  continuity_source: CONTINUITY_JPG.includes('ut07') ? 'ut07_last_frame' : 'master_00-08',
  likeness_ref_coordinator: LIKENESS_COORDINATOR,
  claude_headshot_asset: HEADSHOT_PB,
  claude_neutral_trailer_asset: NEUTRAL_PB,
  video_model: 'bytedance/seedance-2.5',
  video_aspect_ratio: '16:9',
  video_resolution: '1080p',
  framing_note: 'long_master_10-15ft_full_body_walk',
  master_in_tc: '00:08:000',
  master_out_tc: '00:18:000',
  extracted_tc: '00:08:000',
  continuity_plate: 'continuity_master_00-08-000',
  pending_approval: true,
  canonical_2_9_regen_08_18_start: true,
  regen_note: 'Woods-only I2V start — no trailer/doorway; likeness from headshot refs only',
  image_model: MODEL
}

const fd = new FormData()
fd.append('file', new Blob([outBuf], { type: 'image/jpeg' }), '0818-panel-start-woods-walk.jpg')
fd.append('kind', 'storyboard')
fd.append('title', '2_9 08–18 — panel start (woods walk @ 00:08)')
fd.append(
  'notes',
  'Regenerated Studio start for cumv24 — EXT woods full-body walk; blocks trailer doorway drift.'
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

const archiveIds = new Set(SUPERSEDE)
const allStarts = await pb.collection('project_assets').getFullList({
  filter: `project="${PID}" && kind="storyboard"`,
  batch: 200
})
for (const a of allStarts) {
  if (a.id === asset.id) continue
  const tiedToShot = a.metadata?.shot_id === SHOT || SUPERSEDE.includes(a.id)
  if (!tiedToShot) continue
  if (a.metadata?.frame_role === 'end') continue
  const meta = {
    ...(a.metadata || {}),
    superseded_by: asset.id,
    archived_2_9_0818: true,
    superseded_reason: 'woods i2v panel start regen (no trailer)'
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
console.log(
  JSON.stringify(
    {
      storyboardStartAssetId: asset.id,
      supersededStarts: [...archiveIds],
      localPath: OUT_JPG,
      prefillStartFrameUrl: prefill.startFrameUrl,
      prefillMatches: prefill.startFrameUrl?.includes(asset.id),
      panelUrl
    },
    null,
    2
  )
)