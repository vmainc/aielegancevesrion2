/**
 * Shot 2_9 — contiguous regen 00:08:000 → 00:18:000 (~10 s) on Shot_2_9_d457.
 * Replaces separate R2-only 4 s moose-call slice strategy for motion arc.
 *
 * Stage-only by default (no credits). Queue:
 *   AIFS_CONFIRM_VIDEO_QUEUE=1 node scripts/aifs-queue-shot-2-9-regen-08-18.mjs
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
/** OpenRouter + Atlas/WaveSpeed Seedance 2.5: 4–30 s; 10 matches master 00:08→00:18 window. */
const DURATION = Number(process.env.SHOT_29_0818_DURATION || '10') || 10
const CLAUDE_ID = 'jqzzmzmdjpfrp57'
const CLAUDE_HEADSHOT_ASSET = 'j1g87nql478qna0'
const CLAUDE_NEUTRAL_TRAILER_ASSET_DEFAULT = '2tizafugi499qq2'
const SCENE_ID = 'uixmx3kb5vqouc0'
const SHOT_TITLE = '2_9 — Regen contiguous walk (00:08–00:18)'
const SHOT_ID_PIN = (process.env.SHOT_29_0818_SHOT || 'cumv24sd3ip51bx').trim()
const GENERATE_AUDIO = !/^(0|false|no)$/i.test(String(process.env.SHOT_29_0818_GENERATE_AUDIO ?? '1'))
const MOOSE_DIALOGUE_LINE = 'Moose… where are you, boy?'
const MASTER_FILE = 'Shot_2_9_d457.mp4'
const MASTER_ASSET = 'rwfc0q2eyxqgqi6'
const REGEN_01_APPROVED = 'ut07d8l419dj41v'
/** Default: mid-stride walk plate (10 s arc). Override asset id or JPG path via env. */
const PANEL_START_PIN_DEFAULT =
  process.env.SHOT_29_0818_PANEL_START_DEFAULT || 'xnq6yupirsah6z6'
const REGEN_02_SHOT_SUPERSEDED = 'qp50drhycmoqt01'
const LIKENESS_REF_COORDINATOR = 'assets/039f6997-d936-4fb0-a1c3-ef1f6568c026.jpg'

const LIKENESS_POSITIVE = `Lean narrow jaw, hollow cheeks — wiry scraggly thin grey-dark tangled beard matching messy hair (NOT thick bushy white pillow beard, NOT puffy round KK full-moon face). Likeness from HEADSHOT MAIN + neutral trailer doorway ref (${LIKENESS_REF_COORDINATOR}) — wardrobe/scene from woods plate only.`

const PROJECT_STORE =
  process.env.AIFS_PROJECT_STORE ||
  '/Users/doughigson/Library/Application Support/Cursor/AgentStores/cursor_agent_stores/bc-b85d7ee9-3178-45aa-aa4c-72fd0c20d476/files'

const REGEN01_LAST_JPG =
  process.env.SHOT_29_0818_ANCHOR ||
  `${PROJECT_STORE}/media/shot-2-9-regen-02/regen-01-last-claude-start-frame.jpg`
const WALK_START_JPG =
  `${PROJECT_STORE}/media/shot-2-9-regen-02/r2-panel-start-walking-fullbody.jpg`

function resolveContinuityStartJpg () {
  const mode = (process.env.SHOT_29_0818_START_MODE || 'walk').toLowerCase()
  if (process.env.SHOT_29_0818_ANCHOR?.trim()) return process.env.SHOT_29_0818_ANCHOR.trim()
  if (mode === 'continuity' && existsSync(REGEN01_LAST_JPG)) return REGEN01_LAST_JPG
  if (existsSync(WALK_START_JPG)) return WALK_START_JPG
  return REGEN01_LAST_JPG
}

const IMAGE_PROMPT = `Cast in this panel: CLAUDE.
Night woods — camera 10–15 feet back on path. Claude MID-STRIDE walking on moonlit trail, FULL BODY, olive-tan button shirt. PROPS (canonical): flashlight in LEFT hand; shotgun in RIGHT hand, barrel pointing down at side (master d457 woods grammar). ${LIKENESS_POSITIVE} No moose, dog on screen.`

const MOTION_IDENTITY_LED = `Exactly ${DURATION} seconds. Cast in this panel: CLAUDE only.
EXT. NIGHT — EXTERIOR ONLY. Photoreal cinematic ONE continuous shot — BACKGROUND LOCK: same night woods, path, moonlight, and flashlight spill as panel start; this clip continues directly from regen #1 approved splice OUT @ master 00:08:000 (${REGEN_01_APPROVED}). No location change through 00:18:000.

CAMERA: master 10–15 feet from Claude on the path — long/medium-wide, FULL BODY head-to-toe visible entire clip; static camera or very slow backward drift only (no push-in, no close-up, no hips-up crop).

TIMELINE (clip second 0 = master 00:08:000):
ACT 1 — forward walk into call (~3.5s): Claude WALKS FORWARD continuously along the path — clear leg steps, body translating through frame. Searching tired expression; natural breathing; mouth mostly closed until call beat.
ACT 2 — off-screen moose call (~2.5s): Clip **~3.0–5.5s** (master **00:11.800–00:14.300**). Mouth OPEN — speaking "${MOOSE_DIALOGUE_LINE}". **SHOTGUN CONTINUITY:** before call, shotgun in right hand barrel down; for the call beat **cradle shotgun under right armpit against ribs** (or secure on sling if shown) so **RIGHT HAND IS FREE** to cup mouth — shotgun must **NOT** lift, rotate vertical, or fuse to the cupping hand. Flashlight in LEFT hand; beam may dip slightly during call but stay plausible.
ACT 3 — walk through (~4.5s): Return shotgun to right-hand side carry (barrel down); continue forward walk. Camera may ease medium-wide → medium as he approaches.

IDENTITY LOCK: ${LIKENESS_POSITIVE} HEADSHOT MAIN (${CLAUDE_HEADSHOT_ASSET}) + neutral trailer (${CLAUDE_NEUTRAL_TRAILER_ASSET_DEFAULT}). Sandy olive-tan shirt (NOT charcoal). No face drift.

PROPS LOCK: **flashlight (left) + shotgun (right)** — Claude carries his shotgun in the woods (same as master). Never delete the shotgun from the scene; fix only the **call-beat hand mechanics**.

AUDIO: ${GENERATE_AUDIO ? `Seedance generated audio ON — include Claude spoken line "${MOOSE_DIALOGUE_LINE}" in delivery. Editor may still mux master voice from ${MASTER_ASSET} for compare.` : 'Silent picture; master audio in NLE.'} Night woods ambience OK; no dog bark on screen.

Master splice IN 00:08:000 OUT 00:18:000. 24fps. 1080p 16:9. No subtitles.`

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
  'portrait-only framing',
  'gun fused to hand',
  'weapon stuck to palm',
  'weapon fused to fingers',
  'shotgun fused to forearm',
  'gun welded to wrist',
  'malformed grip',
  'gun moves with cupped hand',
  'weapon rises with cupped hand',
  'shotgun vertical at cheek',
  'barrel pointing at face',
  'shotgun parented to cupped hand',
  'rigid gun rotation with arm',
  'shotgun disappears',
  'missing shotgun',
  'no weapon when master has shotgun'
].join(', ')

const env = {}
for (const line of readFileSync(ENV_PATH, 'utf8').split('\n')) {
  const m = line.match(/^([^#=]+)=(.*)$/)
  if (m) env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '')
}

const CONTINUITY_JPG = resolveContinuityStartJpg()

if (process.env.AIFS_CONFIRM_VIDEO_QUEUE && !process.env.SHOT_29_0818_START_ASSET?.trim()) {
  if (!existsSync(CONTINUITY_JPG)) {
    throw new Error(`Missing continuity start frame: ${CONTINUITY_JPG}`)
  }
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
      'Contiguous regen on d457: 00:08–00:18 (~10s). Walk + moose-call lip performance; master audio in NLE. Seedance 2.5 silent 1080p.',
    shot_type: 'long',
    camera_move: 'static master 10-15ft',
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
      title: '2_9 regen 00:08-00:18 (10s walk)',
      description:
        `NLE splice ${MASTER_FILE} 00:08–00:18. CLAUDE + shotgun + flashlight. Moose call w/ armpit cradle (no fused gun). Start xnq/00:08 plate. Audio ON. Supersedes R2 ${REGEN_02_SHOT_SUPERSEDED}.`,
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
    const meta = { ...(a.metadata || {}), superseded_by: startAssetId, archived_2_9_0818: true }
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
    shot_2_9_regen: '08-18',
    regen_mode: 'identity_led',
    master_in_tc: '00:08:000',
    master_out_tc: '00:18:000',
    continuity_from_regen_01_out: '00:08:000',
    dialogue_line: 'Moose… where are you, boy?',
    dialogue_in_tc: '00:11:800',
    dialogue_out_tc: '00:14:300',
    master_file: MASTER_FILE,
    master_asset_id: MASTER_ASSET,
    extracted_tc: '00:08:000',
    claude_headshot_asset: CLAUDE_HEADSHOT_ASSET,
    claude_neutral_trailer_asset: CLAUDE_NEUTRAL_TRAILER_ASSET_DEFAULT,
    claude_headshot_priority: 1,
    likeness_ref_coordinator: LIKENESS_REF_COORDINATOR,
    likeness_ref_role: 'neutral_trailer_doorway_not_location',
    video_model: MODEL,
    video_aspect_ratio: ASPECT_RATIO,
    video_resolution: RESOLUTION,
    framing_note: 'long_master_10-15ft_full_body_walk',
    regen_01_reference_video: REGEN_01_APPROVED,
    supersedes_shot_id: REGEN_02_SHOT_SUPERSEDED,
    pending_approval: true,
    canonical_2_9_regen_08_18: true,
    video_generate_audio: GENERATE_AUDIO,
    generate_audio: GENERATE_AUDIO,
    panel_start_asset: PANEL_START_PIN_DEFAULT,
    start_plate_version: 'v4-shotgun-continuity',
    continuity_doc: 'docs/shot-2-9-regen-08-18-continuity.md',
    source:
      startAssetId === PANEL_START_PIN_DEFAULT
        ? 'studio_xnq_v4_shotgun_00_08'
        : 'uploaded_0818_start'
  }
  await pb.collection('project_assets').update(startAssetId, { metadata: startMeta })
}

const { shot, panelIndex } = await ensureShot(SCENE_ID)
const SHOT = shot.id
const sortOrder = shot.sort_order ?? panelIndex

await patchShot({ sceneId: SCENE_ID, shotId: SHOT })

let startAssetId = process.env.SHOT_29_0818_START_ASSET?.trim() || PANEL_START_PIN_DEFAULT

if (!process.env.SHOT_29_0818_START_ASSET?.trim()) {
  try {
    await pb.collection('project_assets').getOne(startAssetId)
    console.log('Reuse panel start asset:', startAssetId)
  } catch {
    if (!existsSync(CONTINUITY_JPG)) {
      throw new Error(`Missing start asset ${startAssetId} and JPG: ${CONTINUITY_JPG}`)
    }
    const uploaded = await uploadAsset({
      filePath: CONTINUITY_JPG,
      kind: 'storyboard',
      title: '2_9 08–18 — panel start (walk / regen1 OUT)',
      notes: 'Contiguous regen start @ master 00:08 — walk plate or regen #1 last Claude.',
      metadata: {
        scene_id: SCENE_ID,
        shot_id: SHOT,
        frame_role: 'start',
        shot_2_9_regen: '08-18',
        master_in_tc: '00:08:000',
        master_out_tc: '00:18:000',
        extracted_tc: '00:08:000',
        pending_approval: true
      }
    })
    startAssetId = uploaded.id
    console.log('Uploaded storyboard start:', startAssetId)
  }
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
    generateAudio: GENERATE_AUDIO,
    includeSpokenDialogue: GENERATE_AUDIO,
    dialogueTurns: GENERATE_AUDIO
      ? [
          {
            speakerId: CLAUDE_ID,
            speakerName: 'CLAUDE',
            line: MOOSE_DIALOGUE_LINE,
            tone: 'tired, calling off-screen to his dog'
          }
        ]
      : undefined,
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

const panelUrl = `${studioPanelUrl(PID, SCENE_ID, SHOT)}&characterIds=${CLAUDE_ID}`
const result = {
  regenMode: 'identity_led',
  window: '00:08:000–00:18:000',
  projectId: PID,
  sceneId: SCENE_ID,
  shotId: SHOT,
  storyboardStartAssetId: startAssetId,
  masterAssetId: MASTER_ASSET,
  regen01Approved: REGEN_01_APPROVED,
  supersedesR2ShotId: REGEN_02_SHOT_SUPERSEDED,
  continuityStartPath: CONTINUITY_JPG,
  model: MODEL,
  aspectRatio: ASPECT_RATIO,
  resolution: RESOLUTION,
  durationSeconds: DURATION,
  generateAudio: GENERATE_AUDIO,
  maxSeedanceDurationNote: 'OpenRouter bytedance/seedance-2.5 supports 4–30s; 10s selected for master window.',
  videoJobId: null,
  status: 'pending_approval',
  panelUrl,
  storyboardUrl: `${BASE}/projects/${PID}/storyboard?scene=${SCENE_ID}`
}

console.log('\n--- Shot 2_9 regen 00:08–00:18 (pending approval) ---')
console.log(JSON.stringify(result, null, 2))
console.log('Panel:', panelUrl)
console.log('\nNo video job queued (credits protected) unless AIFS_CONFIRM_VIDEO_QUEUE=1.')