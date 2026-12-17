/**
 * Shot 2_9 08–18 — v4 face-lock on full-body woods @ 00:08 (HEADSHOT / green-screen identity).
 *   node scripts/aifs-regen-2-9-0818-panel-start-v4.mjs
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
const SUPERSEDE = (process.env.SHOT_29_0818_SUPERSEDE ||
  'r2s7ki36ikfdtxn,8714kkcqzocvg6v,ph9gs9h5dfchd7b,gc1sr8jni24t8ka')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)
const BASE = 'https://aifilmstud.io'
const MODEL = process.env.IMAGE_MODEL || 'nano-banana-2'

const STORE =
  process.env.AIFS_PROJECT_STORE ||
  '/Users/doughigson/Library/Application Support/Cursor/AgentStores/cursor_agent_stores/bc-b85d7ee9-3178-45aa-aa4c-72fd0c20d476/files'

const CONTINUITY =
  process.env.SHOT_29_0818_CONTINUITY ||
  `${STORE}/media/shot-2-9-regen-02/continuity_master_00-08-000.jpg`
const HEADSHOT_LOCAL = `${STORE}/media/claude-headshot-main-face-closeup.jpg`
const NO_GUN = /^(1|true|yes)$/i.test(String(process.env.SHOT_29_0818_NO_GUN || ''))
const VERSION = NO_GUN ? 'v5-no-gun' : 'v4-face-lock'
const OUT =
  process.env.SHOT_29_0818_START_OUT ||
  `${STORE}/media/shot-2-9-regen-08-18/panel-start-woods-walk-${VERSION}.jpg`

const PASS1 = `Cast in this panel: CLAUDE only.
EXT. NIGHT WOODS — photoreal STILL. Match attached continuity frame: 10–15 ft camera, full-body mid-stride walk on moonlit path, olive-tan sandy button work shirt, jeans, boots, flashlight spill, brush geometry — keep path, lighting, and walk pose.${
  NO_GUN
    ? ' PROPS: flashlight in one hand only; walking stick in other hand OR hand at side — NO shotgun, NO rifle, NO long gun.'
    : ' Do NOT change pose, legs, props, or background.'
}

INPAINT ONLY head skin, hair, beard inside existing head silhouette. HEAD SCALE: small vs frame — full-body master, head ~8–12% of frame height (NOT close-up portrait paste).

Identity from green-screen HEADSHOT MAIN reference: lean narrow jaw, hollow cheeks, wiry scraggly thin grey-dark tangled beard with brown mixed in (NOT thick bushy white pillow beard, NOT Kris Kristofferson round full-moon face). Match HEADSHOT eyes, hairline, beard texture.

Feathered seamless blend at temples, jaw, collar. No trailer, no doorway. 16:9 1080p. No text.`

const env = {}
for (const line of readFileSync(ENV_PATH, 'utf8').split('\n')) {
  const m = line.match(/^([^#=]+)=(.*)$/)
  if (m) env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '')
}
if (!existsSync(CONTINUITY)) throw new Error(`Missing ${CONTINUITY}`)
if (!existsSync(HEADSHOT_LOCAL)) throw new Error(`Missing ${HEADSHOT_LOCAL}`)
mkdirSync(dirname(OUT), { recursive: true })

const pb = new PocketBase(`${BASE}/pb`)
await pb.collection('_superusers').authWithPassword(
  env.POCKETBASE_ADMIN_EMAIL,
  env.POCKETBASE_ADMIN_PASSWORD
)
const proj = await pb.collection('creative_projects').getOne(PID)
const client = await pb.collection('users').impersonate(proj.owned_by, 3600)
const bearer = `Bearer ${client.authStore.token}`

const shots = await pb.collection('creative_shots').getFullList({
  filter: `scene="${SCENE}"`,
  sort: 'sort_order'
})
const shotRow = await pb.collection('creative_shots').getOne(SHOT)
const panelIndex = shots.findIndex((s) => s.id === SHOT)

const du = (p) => `data:image/jpeg;base64,${readFileSync(p).toString('base64')}`
const continuityData = du(CONTINUITY)
const headshotData = du(HEADSHOT_LOCAL)
const identityUrls = [
  headshotData,
  `${BASE}/api/projects/${PID}/assets/${HEADSHOT_PB}/media`
]

console.log('Generating v4 face-lock…')
const gen = await fetch(`${BASE}/api/generate/image`, {
  method: 'POST',
  headers: { Authorization: bearer, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    prompt: PASS1,
    model: MODEL,
    aspectRatio: '16:9',
    purpose: 'video_start_frame',
    referenceImageUrls: identityUrls,
    continuityReferenceImageUrls: [continuityData]
  })
})
const genText = await gen.text()
if (!gen.ok) throw new Error(`${gen.status} ${genText.slice(0, 500)}`)
const genJson = JSON.parse(genText)
let raw = (genJson.urls || []).find((u) => typeof u === 'string' && u.trim())
if (!raw) throw new Error('no url')
let buf
if (raw.startsWith('data:image/')) buf = Buffer.from(raw.split(',')[1], 'base64')
else {
  const u = raw.startsWith('/api/') ? `${BASE}${raw}` : raw
  const r = await fetch(u, { headers: { Authorization: bearer } })
  buf = Buffer.from(await r.arrayBuffer())
}
writeFileSync(OUT, buf)

const metadata = {
  scene_id: SCENE,
  shot_id: SHOT,
  panel_index: panelIndex >= 0 ? panelIndex : 2,
  sort_order: shotRow.sort_order ?? 3,
  frame_role: 'start',
  character_ids: [CLAUDE_ID],
  shot_2_9_regen: '08-18',
  source: 'v4_face_lock_full_body_00_08',
  start_version: VERSION,
  no_gun: NO_GUN,
  face_lock_version: 4,
  claude_headshot_asset: HEADSHOT_PB,
  video_resolution: '1080p',
  video_aspect_ratio: '16:9',
  master_in_tc: '00:08:000',
  canonical_2_9_regen_08_18_start: true,
  pending_approval: true,
  superseded_starts: SUPERSEDE
}

const fd = new FormData()
fd.append('file', new Blob([buf], { type: 'image/jpeg' }), '0818-panel-start-v4.jpg')
fd.append('kind', 'storyboard')
fd.append('title', '2_9 08–18 — panel start v4 (HEADSHOT face-lock @ 00:08)')
fd.append('notes', 'Full-body woods continuity + green HEADSHOT lean/wiry inpaint for cumv24.')
fd.append('metadata', JSON.stringify(metadata))
const up = await fetch(`${BASE}/api/projects/${PID}/assets/upload`, {
  method: 'POST',
  headers: { Authorization: bearer },
  body: fd
})
const asset = JSON.parse(await up.text()).asset
console.log('Pinned start:', asset.id)

for (const a of await pb.collection('project_assets').getFullList({
  filter: `project="${PID}" && kind="storyboard"`,
  batch: 300
})) {
  if (a.id === asset.id) continue
  const tied = a.metadata?.shot_id === SHOT || SUPERSEDE.includes(a.id)
  if (!tied || a.metadata?.frame_role === 'end') continue
  const meta = {
    ...(a.metadata || {}),
    superseded_by: asset.id,
    archived_2_9_0818: true,
    superseded_reason: 'v4 headshot face-lock on woods @ 00:08'
  }
  delete meta.shot_id
  await pb.collection('project_assets').update(a.id, { metadata: meta })
}

const pre = await fetch(
  `${BASE}/api/projects/${PID}/video-panel-prefill?sceneId=${SCENE}&shotId=${SHOT}&characterIds=${CLAUDE_ID}`,
  { headers: { Authorization: bearer } }
).then((r) => r.json())
console.log(
  JSON.stringify(
    {
      storyboardStartAssetId: asset.id,
      localPath: OUT,
      prefillStartFrameUrl: pre.startFrameUrl,
      prefillMatches: pre.startFrameUrl?.includes(asset.id),
      panelUrl: `${BASE}/tools/video-generation?projectId=${PID}&sceneId=${SCENE}&shotId=${SHOT}&characterIds=${CLAUDE_ID}`
    },
    null,
    2
  )
)