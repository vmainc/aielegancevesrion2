/**
 * Queue echo-tail gens on Alien Raptors buckshot scene (07–09 + 05 + 06).
 *
 * Dialogue: motion prompt on the shot is picture/beats only. Lines go through
 * includeSpokenDialogue + dialogueTurns (same as the AIFS dialogue panel).
 *
 * Run from aielegance-main:
 *   node --experimental-strip-types scripts/aifs-setup-echo-generate.mjs
 *   QUEUE=09,07,08 node --experimental-strip-types scripts/aifs-setup-echo-generate.mjs
 */
import PocketBase from 'pocketbase'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { basename } from 'path'
import { execSync } from 'child_process'
import { resolveVideoGenerationUserPrompt } from '../lib/video-generation-audio-policy.ts'

const WORK = '/Users/doughigson/Movies/Alien Raptors/ALIEN_RAPTORS_work'
const ENV_PATH = '/Users/doughigson/dev/aielegance-main/.env'
const PID = 'if27sesu9gvxjrl'
const SCENE = 'phorhq5ak44inwi'
const BASE = 'https://aifilmstud.io'
const MASTER = '/Users/doughigson/Movies/Alien Raptor/FULL/ALIEN RAPTORS 69 MINUTES_1080p.mp4'
const SCOUT = '/Users/doughigson/Downloads/scout_raptor_4_isolated_pngs/scout_raptor_front.png'
const BUCKSHOT = "Whoever's in there, come on out or you're going to get a load of buckshot."
const MODEL = 'bytedance/seedance-2.5'
const NEGATIVE =
  'subtitles, captions, daylight, jump scare, teleport, lush green forest, fog, interior, ceiling, studio wall, biomechanical metal raptor, wrong dog breed, two dogs, Claude in black denim, cap on Claude, crater floodlights, shaky horror cam, comedy'

const CLAUDE_VOICE =
  'elderly rugged American male, tired stern authority — use for raptor mimic timbre when RAPTOR speaks'

const WALK = `${WORK}/plates/_07_walkoff_start_from_raw.jpg`
const BUSH = `${WORK}/plates/_08_bush_raptor_anchor_from_raw.jpg`
const MOOSE_START = `${WORK}/frame_20s.jpg`

/** Motion / picture only — no quoted lines. */
const MOTION_09 = `EXT. NIGHT — EXTERIOR ONLY. Photoreal cinematic ONE continuous shot, NO CUTS. Match start frame geography and wardrobe from ALIEN RAPTORS master @ 37:30 brush sequence. Moonlit rural night, lifted blacks, flashlight practical on dirt, dry tan bare brush — never crater floodlights or studio backdrop.

Cast in this panel: CLAUDE, MOOSE, RAPTOR (scout).

ACT 1 — WALK-OFF (~4s): CLAUDE and MOOSE the bloodhound turn away from the thicket and start down the dirt path. Flashlight spill on ground. Subtle walking motion.

ACT 2 — PAN TO THICKET (~3s): Camera slowly pans toward the dry brush they left — bare tangled branches as master @ 37:15. No humans by end of pan.

ACT 3 — RAPTOR REVEAL (~4s): Scout RAPTOR undissolves inside brush — optical resolve, NOT jump scare. Olive-gray pebbled hide, cyan lines, blue chest orb — match scout reference.

ACT 4 — MIMIC (~4s): Raptor settled in brush, subtle jaw and head motion on the mimic beat.

24fps feature. Quiet dread. No subtitles.`

const MOTION_07 = `Cast in this panel: CLAUDE, MOOSE.
EXT. NIGHT — EXTERIOR ONLY. Photoreal cinematic. Match start frame: MOOSE bloodhound foreground, CLAUDE with flashlight on dirt path, moonlit brush. They walk away toward trailer. One continuous shot, subtle motion, lifted blacks, 24fps. No subtitles.`

const MOTION_08 = `EXT. NIGHT — EXTERIOR ONLY. Photoreal ONE continuous shot. Match start frame: dry moonlit brush @ master 37:15 — lifted blacks, tan bare twigs.

Cast in this panel: RAPTOR (scout).

Camera holds then slight drift into thicket. Scout RAPTOR undissolves/emerges through branches (optical resolve, not jump scare). Olive-gray pebbled hide, blue eyes, cyan lines, chest orb — match scout reference. Subtle jaw motion on speak beat.

24fps. No subtitles.`

const MOTION_05 = `EXT. NIGHT — EXTERIOR ONLY. Dense dry brush, moonlit, lifted blacks. Cast in this panel: RAPTOR (scout).
Scout RAPTOR undissolves through tangled bare bushes — branches part around head and shoulders. Olive-gray hide, cyan lines, blue chest orb. No humans. Locked camera, eye level. Quiet dread. 24fps. No subtitles.`

const MOTION_06 = `NIGHT — EXTERIOR. Cast in this panel: MOOSE.
Medium-low angle. Bloodhound MOOSE frozen mid-walk, turned looking back toward dark bushes, ears raised, confused uncertain expression. Flashlight spill on dirt. Claude's legs walking away soft in background. Photoreal, 24fps, one shot. No subtitles.`

const DIALOGUE_09 = [
  { speakerName: 'CLAUDE', line: 'Come on, Moose.', tone: 'tired, calling the dog' },
  { speakerName: 'RAPTOR', line: BUCKSHOT, tone: 'mimicking Claude exactly, uncanny' }
]

const DIALOGUE_07 = [{ speakerName: 'CLAUDE', line: 'Come on, Moose.', tone: 'tired, calling the dog' }]

const DIALOGUE_08 = [
  { speakerName: 'RAPTOR', line: BUCKSHOT, tone: 'mimicking Claude exactly, uncanny' }
]

function buildGenerationPrompt (motion, dialogueTurns) {
  const withDialogue = dialogueTurns?.length
  return resolveVideoGenerationUserPrompt({
    prompt: motion,
    includeSpokenDialogue: withDialogue,
    dialogueTurns: dialogueTurns || [],
    voiceLocks: withDialogue ? [{ name: 'CLAUDE', voiceDescription: CLAUDE_VOICE }] : []
  })
}

const SHOTS = {
  '09': {
    shotId: '3fhtme575vk14sh',
    title: '09 — Master echo tail',
    duration: 15,
    motion: MOTION_09,
    dialogueTurns: DIALOGUE_09,
    start: WALK,
    refs: [SCOUT, BUSH]
  },
  '07': {
    shotId: '0knn4i1e50kxisq',
    title: '07 — Walk-off',
    duration: 6,
    motion: MOTION_07,
    dialogueTurns: DIALOGUE_07,
    start: WALK,
    refs: []
  },
  '08': {
    shotId: 'ci3x7itqtbvvkfu',
    title: '08 — Raptor buckshot mimic',
    duration: 10,
    motion: MOTION_08,
    dialogueTurns: DIALOGUE_08,
    start: BUSH,
    refs: [SCOUT]
  },
  '05': {
    shotId: 'ngf1i9boe76j1xo',
    title: '05 — Raptor bush emerge',
    duration: 6,
    motion: MOTION_05,
    dialogueTurns: null,
    start: BUSH,
    refs: [SCOUT]
  },
  '06': {
    shotId: '6d2uiuubf6h9z7r',
    title: '06 — Moose confused',
    duration: 5,
    motion: MOTION_06,
    dialogueTurns: null,
    start: MOOSE_START,
    refs: []
  }
}

const queueKeys = (process.env.QUEUE || '09,07,08,05,06')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean)

for (const p of [WALK, BUSH, MOOSE_START]) {
  if (existsSync(p)) continue
  if (p === WALK) execSync(`ffmpeg -y -ss 2268 -i "${MASTER}" -frames:v 1 -q:v 2 "${p}"`, { stdio: 'ignore' })
  else if (p === BUSH) execSync(`ffmpeg -y -ss 2255 -i "${MASTER}" -frames:v 1 -q:v 2 "${p}"`, { stdio: 'ignore' })
  else if (p === MOOSE_START) execSync(`ffmpeg -y -ss 2268 -i "${MASTER}" -frames:v 1 -q:v 2 "${p}"`, { stdio: 'ignore' })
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

async function stageFile (filePath) {
  const fd = new FormData()
  fd.append('file', new Blob([readFileSync(filePath)]), basename(filePath))
  const j = await fetch(`${BASE}/api/generate/video/start-frame`, {
    method: 'POST',
    headers: { Authorization: bearer },
    body: fd
  }).then(r => r.json())
  if (!j.url) throw new Error('stage ' + JSON.stringify(j).slice(0, 200))
  return j.url
}

const results = []

for (const key of queueKeys) {
  const spec = SHOTS[key]
  if (!spec) {
    console.warn('skip unknown key', key)
    continue
  }
  if (!existsSync(spec.start)) throw new Error(`missing start frame: ${spec.start}`)

  const hasDialogue = Boolean(spec.dialogueTurns?.length)
  const apiPrompt = buildGenerationPrompt(spec.motion, spec.dialogueTurns)

  await fetch(`${BASE}/api/projects/${PID}/scenes/${SCENE}/shots/${spec.shotId}`, {
    method: 'PATCH',
    headers: { Authorization: bearer, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      videoPrompt: spec.motion,
      negativePrompt: NEGATIVE,
      durationSeconds: spec.duration
    })
  })

  const refUrls = []
  for (const r of spec.refs) {
    if (existsSync(r)) refUrls.push(await stageFile(r))
  }

  const videoBody = {
    model: MODEL,
    aspectRatio: '16:9',
    resolution: '1080p',
    projectId: PID,
    sceneId: SCENE,
    shotId: spec.shotId,
    prompt: apiPrompt,
    negativePrompt: NEGATIVE,
    frameImageUrl: await stageFile(spec.start),
    durationSeconds: spec.duration,
    generateAudio: hasDialogue,
    includeSpokenDialogue: hasDialogue
  }
  if (refUrls.length) videoBody.referenceImageUrls = refUrls

  const job = await fetch(`${BASE}/api/generate/video`, {
    method: 'POST',
    headers: { Authorization: bearer, 'Content-Type': 'application/json' },
    body: JSON.stringify(videoBody)
  }).then(async r => {
    const t = await r.text()
    if (!r.ok) throw new Error(`${key} video ${r.status} ${t.slice(0, 350)}`)
    return JSON.parse(t)
  })

  const jobId = job.jobId || job.id
  results.push({
    key,
    title: spec.title,
    shotId: spec.shotId,
    jobId,
    duration: spec.duration,
    includeSpokenDialogue: hasDialogue,
    dialogueTurns: spec.dialogueTurns,
    panelUrl: `${BASE}/tools/video-generation?projectId=${PID}&sceneId=${SCENE}&shotId=${spec.shotId}`
  })
  console.log('Queued', key, jobId, hasDialogue ? '+ dialogue' : 'silent')
}

const manifest = {
  queuedAt: new Date().toISOString(),
  dialoguePolicy: 'motion prompt on shot = picture only; lines via includeSpokenDialogue + dialogueTurns',
  storyboard: `${BASE}/projects/${PID}/storyboard?scene=${SCENE}`,
  model: MODEL,
  applyProjectLook: false,
  master: MASTER,
  shots: results
}
writeFileSync(`${WORK}/aifs_echo_generate_manifest.json`, JSON.stringify(manifest, null, 2))

const md = `# AI Film Studio — echo tail gens

**Project:** [Alien Raptors](${BASE}/projects/${PID})  
**Scene:** [Brush thicket @ 37:30 — Storyboard](${manifest.storyboard})

## Dialogue (one place only)

- **Motion prompt** on each shot = picture / camera / beats — **no quoted lines**.
- **Include spoken dialogue** in the video panel (or re-run queue script) holds every line, in order.
- Do not paste dialogue into the big motion box — that duplicates the dialogue feature.

## Panel settings

| Setting | Value |
|---------|--------|
| Model | **Seedance 2.5** |
| **Apply project look** | **OFF** |
| **05 / 06** | Dialogue **off**, audio **off** |
| **07 / 08 / 09** | Dialogue **on**, audio **on** |

## Dialogue turns (07 / 08 / 09)

**09 — sequential**
1. CLAUDE (tired): "Come on, Moose."
2. RAPTOR (mimicking Claude, uncanny): buckshot line

**07:** CLAUDE — "Come on, Moose."  
**08:** RAPTOR (mimic) — buckshot line  

Master motion text: \`plates/09_MASTER_ECHO_TAIL_PROMPT.md\`

## Re-queue

\`\`\`bash
cd /Users/doughigson/dev/aielegance-main
node --experimental-strip-types scripts/aifs-setup-echo-generate.mjs
\`\`\`

## Last queue (${manifest.queuedAt})

${results.map(r => `- **${r.key}** [\`${r.jobId}\`](${r.panelUrl})`).join('\n')}
`
writeFileSync(`${WORK}/AIFS_ECHO_SETUP.md`, md)
console.log('\nWrote', `${WORK}/AIFS_ECHO_SETUP.md`)
console.log(JSON.stringify(manifest, null, 2))