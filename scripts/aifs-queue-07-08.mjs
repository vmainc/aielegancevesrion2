/**
 * Queue 07 walk-off + 08 raptor mimic on AIFS buckshot scene.
 * Run: node "/Users/doughigson/Movies/Alien Raptors/ALIEN_RAPTORS_work/scripts/aifs_queue_07_08.mjs"
 */
import PocketBase from 'pocketbase'
import { readFileSync, writeFileSync } from 'fs'
import { basename } from 'path'

const WORK = '/Users/doughigson/Movies/Alien Raptors/ALIEN_RAPTORS_work'
const ENV_PATH = '/Users/doughigson/dev/aielegance-main/.env'
const PID = 'if27sesu9gvxjrl'
const SCENE = 'phorhq5ak44inwi'
const BASE = 'https://aifilmstud.io'
const SCOUT = '/Users/doughigson/Downloads/scout_raptor_4_isolated_pngs/scout_raptor_front.png'

function appendLine (prompt, line, { speakerName, tone } = {}) {
  const base = prompt.trim()
  const parts = ['SPOKEN DIALOGUE (must be clearly audible in the clip):']
  if (speakerName) parts.push(`Speaker: ${speakerName}`)
  if (tone && tone.toLowerCase() !== 'neutral') parts.push(`Delivery only, never spoken aloud: ${tone}`)
  parts.push(
    speakerName
      ? `${speakerName} says this line aloud: "${line.trim()}"`
      : `Line (spoken aloud): "${line.trim()}"`
  )
  return `${base}\n\n${parts.join('\n')}`
}

const env = {}
for (const line of readFileSync(ENV_PATH, 'utf8').split('\n')) {
  const m = line.match(/^([^#=]+)=(.*)$/)
  if (m) env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '')
}
const pb = new PocketBase(`${BASE}/pb`)
await pb.collection('_superusers').authWithPassword(env.POCKETBASE_ADMIN_EMAIL, env.POCKETBASE_ADMIN_PASSWORD)
const proj = await pb.collection('creative_projects').getOne(PID)
const client = await pb.collection('users').impersonate(proj.owned_by, 3600)
const bearer = `Bearer ${client.authStore.token}`

async function uploadAsset (filePath, meta) {
  const fd = new FormData()
  fd.append('file', new Blob([readFileSync(filePath)]), basename(filePath))
  fd.append('kind', meta.kind || 'storyboard')
  fd.append('title', meta.title)
  fd.append('notes', meta.notes || '37:30 echo beat')
  fd.append('metadata', JSON.stringify(meta.metadata || {}))
  const res = await fetch(`${BASE}/api/projects/${PID}/assets/upload`, {
    method: 'POST', headers: { Authorization: bearer }, body: fd
  })
  const t = await res.text()
  if (!res.ok) throw new Error(`upload ${meta.title}: ${res.status} ${t.slice(0, 200)}`)
  return JSON.parse(t).asset
}

async function stageFile (filePath) {
  const fd = new FormData()
  fd.append('file', new Blob([readFileSync(filePath)]), basename(filePath))
  const j = await fetch(`${BASE}/api/generate/video/start-frame`, {
    method: 'POST', headers: { Authorization: bearer }, body: fd
  }).then(r => r.json())
  if (!j.url) throw new Error('stage ' + JSON.stringify(j).slice(0, 200))
  return j.url
}

async function queueVideo (opts) {
  const res = await fetch(`${BASE}/api/generate/video`, {
    method: 'POST',
    headers: { Authorization: bearer, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'bytedance/seedance-2.5', aspectRatio: '16:9', resolution: '1080p', projectId: PID, sceneId: SCENE, ...opts })
  })
  const t = await res.text()
  if (!res.ok) throw new Error(`video ${res.status} ${t.slice(0, 300)}`)
  return JSON.parse(t)
}

const results = []

// --- 07 Walk-off ---
const s07base = `Cast in this panel: CLAUDE, MOOSE.
EXT. NIGHT. Photoreal cinematic. Match start frame: MOOSE bloodhound foreground right, CLAUDE with flashlight on dirt path, moonlit brush. Claude calls dog and they walk away toward trailer. One continuous shot, subtle motion, lifted blacks, 24fps. No subtitles.`
const s07prompt = appendLine(s07base, 'Come on, Moose.', { speakerName: 'CLAUDE', tone: 'tired, calling the dog' })

const c07 = await fetch(`${BASE}/api/projects/${PID}/scenes/${SCENE}/shots`, {
  method: 'POST',
  headers: { Authorization: bearer, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    title: '07 — Walk-off (Come on Moose)',
    description: 'From raw lift ~18s — leave thicket toward trailer',
    shotType: 'wide',
    cameraMove: 'static',
    durationSeconds: 6,
    imagePrompt: 'Night walk-off still from master raw',
    videoPrompt: s07prompt,
    negativePrompt: 'subtitles, daylight, two dogs'
  })
}).then(r => r.json())
const SHOT07 = c07.shot.id

await uploadAsset(`${WORK}/plates/_07_walkoff_start_from_raw.jpg`, {
  title: '07 walk-off — start (raw 18s)',
  metadata: { scene_id: SCENE, shot_id: SHOT07, frame_role: 'start', source: 'raw_lift' }
})

const pre07 = await fetch(`${BASE}/api/projects/${PID}/video-panel-prefill?sceneId=${SCENE}&shotId=${SHOT07}&applyProjectLook=0`, { headers: { Authorization: bearer } }).then(r => r.json())
const p07 = `${WORK}/plates/_07_aifs_start.jpg`
writeFileSync(p07, Buffer.from(await (await fetch(`${BASE}${pre07.startFrameUrl}`, { headers: { Authorization: bearer } })).arrayBuffer()))
const job07 = await queueVideo({
  shotId: SHOT07,
  prompt: pre07.prompt || s07prompt,
  negativePrompt: 'subtitles, cap, extra dogs',
  frameImageUrl: await stageFile(p07),
  durationSeconds: 6,
  generateAudio: true
})
results.push({ shot: '07', shotId: SHOT07, jobId: job07.jobId, url: `${BASE}/tools/video-generation?projectId=${PID}&sceneId=${SCENE}&shotId=${SHOT07}` })

// --- 08 Pan + raptor mimic ---
const bushStart = `${WORK}/plates/_08_bush_raptor_anchor_from_raw.jpg`
const walkFrame = `${WORK}/plates/_07_walkoff_start_from_raw.jpg`

const imgPrompt08 = `Cast in this panel: SCOUT RAPTOR.
Photoreal night. REFERENCE A = dry moonlit brush (lock geography/light).
REFERENCE B = scout raptor biomechanical design.
Raptor concealed in thicket, about to emerge. No humans. 16:9 cinematic.`

const c08 = await fetch(`${BASE}/api/projects/${PID}/scenes/${SCENE}/shots`, {
  method: 'POST',
  headers: { Authorization: bearer, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    title: '08 — Pan to raptor + buckshot mimic (Claude voice)',
    description: 'Walk-off pan to bushes; raptor speaks buckshot in Claude voice',
    shotType: 'medium',
    cameraMove: 'pan',
    durationSeconds: 10,
    imagePrompt: imgPrompt08,
    videoPrompt: 'pan raptor mimic',
    negativePrompt: 'subtitles, jump scare'
  })
}).then(r => r.json())
const SHOT08 = c08.shot.id

const fd08 = new FormData()
fd08.append('prompt', imgPrompt08)
fd08.append('model', 'google/gemini-2.5-flash-image')
fd08.append('projectId', PID)
fd08.append('sceneId', SCENE)
fd08.append('shotId', SHOT08)
fd08.append('frameRole', 'start')
fd08.append('aspectRatio', '16:9')
fd08.append('resolution', '2K')
fd08.append('category', 'storyboard')
fd08.append('autoSaveAssets', 'true')
fd08.append('references', new Blob([readFileSync(bushStart)], { type: 'image/jpeg' }), 'brush.jpg')
fd08.append('references', new Blob([readFileSync(SCOUT)], { type: 'image/png' }), 'scout.png')
await fetch(`${BASE}/api/generate/images`, { method: 'POST', headers: { Authorization: bearer }, body: fd08 })

const pre08 = await fetch(`${BASE}/api/projects/${PID}/video-panel-prefill?sceneId=${SCENE}&shotId=${SHOT08}&applyProjectLook=0`, { headers: { Authorization: bearer } }).then(r => r.json())
const p08 = `${WORK}/plates/_08_aifs_raptor_start.jpg`
writeFileSync(p08, Buffer.from(await (await fetch(`${BASE}${pre08.startFrameUrl}`, { headers: { Authorization: bearer } })).arrayBuffer()))

const buckshot = "Whoever's in there, come on out or you're going to get a load of buckshot."
let s08base = `Cast in this panel: RAPTOR.
EXT. NIGHT. Photoreal ONE continuous shot:
Open on Claude and Moose walking away down dirt path (backs, flashlight spill) — match walk-off from this scene.
Camera slowly PANS to moonlit dry brush on the right — same thicket held earlier.
Scout biomechanical RAPTOR pushes through bare branches and emerges.
Raptor delivers mimic line in CLAUDE's vocal timbre — uncanny echo of Claude's earlier threat.
Lifted blacks, 24fps feature. No subtitles.

VOICE LOCK (timbre only, never spoken aloud): CLAUDE: elderly rugged American male, tired authority.`
let s08prompt = appendLine(s08base, buckshot, {
  speakerName: 'RAPTOR',
  tone: 'mimicking Claude exactly, uncanny'
})

const scoutAsset = await uploadAsset(SCOUT, {
  kind: 'other',
  title: 'Scout raptor ref (08)',
  metadata: { scene_id: SCENE, shot_id: SHOT08, source: 'scout_png' }
})

const job08 = await queueVideo({
  shotId: SHOT08,
  prompt: pre08.prompt || s08prompt,
  negativePrompt: 'subtitles, daylight, wrong creature',
  frameImageUrl: await stageFile(p08),
  lastFrameImageUrl: await stageFile(walkFrame),
  durationSeconds: 10,
  generateAudio: true,
  referenceImageUrls: [`/api/projects/${PID}/assets/${scoutAsset.id}/media`]
})
results.push({ shot: '08', shotId: SHOT08, jobId: job08.jobId, url: `${BASE}/tools/video-generation?projectId=${PID}&sceneId=${SCENE}&shotId=${SHOT08}` })

try {
  await uploadAsset(`${WORK}/plates/RAW_walkoff_tail_17p5s.mp4`, {
    kind: 'video',
    title: 'Ref — raw walk-off tail (37:30 lift)',
    notes: 'Timing reference for boards 07–08'
  })
} catch (e) {
  console.warn('video ref upload skipped:', e.message)
}

const manifest = { sourceRaw: `${WORK}/scene_37-30_to_37-51_RAW.mp4`, shots: results }
writeFileSync(`${WORK}/aifs_07_08_walkoff_raptor_manifest.json`, JSON.stringify(manifest, null, 2))
console.log(JSON.stringify(manifest, null, 2))