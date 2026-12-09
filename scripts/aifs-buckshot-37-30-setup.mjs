/**
 * One-shot: scene + 3 boards + start frames + Seedance video queue (Alien Raptors).
 * Run from aielegance-main: node "/Users/doughigson/Movies/Alien Raptors/ALIEN_RAPTORS_work/aifs_setup_buckshot_37-30.mjs"
 */
import PocketBase from 'pocketbase'
import { readFileSync } from 'fs'
import { basename } from 'path'

const WORK = '/Users/doughigson/Movies/Alien Raptors/ALIEN_RAPTORS_work'
const PID = 'if27sesu9gvxjrl'
const BASE = 'https://aifilmstud.io'
const SCENE_HEADING = 'EXT. BRUSH THICKET — NIGHT (master 37:30 buckshot patch)'

function loadEnv () {
  const envPath = '/Users/doughigson/dev/aielegance-main/.env'
  const env = {}
  for (const line of readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^([^#=]+)=(.*)$/)
    if (m) env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '')
  }
  return env
}

async function authBearer () {
  const env = loadEnv()
  const pb = new PocketBase(`${BASE}/pb`)
  await pb.collection('_superusers').authWithPassword(env.POCKETBASE_ADMIN_EMAIL, env.POCKETBASE_ADMIN_PASSWORD)
  const proj = await pb.collection('creative_projects').getOne(PID)
  const client = await pb.collection('users').impersonate(proj.owned_by, 3600)
  return { bearer: `Bearer ${client.authStore.token}`, pb: client, ownerId: proj.owned_by }
}

async function api (bearer, path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: { Authorization: bearer, ...(opts.headers || {}) }
  })
  const text = await res.text()
  let json
  try { json = JSON.parse(text) } catch { json = { raw: text.slice(0, 400) } }
  if (!res.ok) throw new Error(`${opts.method || 'GET'} ${path} ${res.status}: ${json.message || text.slice(0, 200)}`)
  return json
}

async function uploadAsset (bearer, filePath, { title, shotId, sceneId, panelIndex }) {
  const buf = readFileSync(filePath)
  const fd = new FormData()
  fd.append('file', new Blob([buf]), basename(filePath))
  fd.append('kind', 'storyboard')
  fd.append('title', title)
  fd.append('notes', 'Buckshot 37:30 patch — uploaded start frame')
  fd.append(
    'metadata',
    JSON.stringify({
      scene_id: sceneId,
      shot_id: shotId,
      panel_index: panelIndex,
      frame_role: 'start',
      source: 'upload'
    })
  )
  const res = await fetch(`${BASE}/api/projects/${PID}/assets/upload`, {
    method: 'POST',
    headers: { Authorization: bearer },
    body: fd
  })
  const text = await res.text()
  let json
  try { json = JSON.parse(text) } catch { json = {} }
  if (!res.ok) throw new Error(`upload ${title}: ${res.status} ${json.message || text.slice(0, 200)}`)
  return json.asset
}

const SHOTS = [
  {
    title: '02 — CLAUDE close buckshot (REPLACE)',
    sortOrder: 1,
    durationSeconds: 10,
    shotType: 'MCU',
    cameraMove: 'static',
    imagePrompt: `Cast in this panel: CLAUDE. Photoreal night MCU. CLAUDE — messy grey hair, grey beard, stained olive-grey work shirt, weathered face — flashlight in left hand toward camera, shotgun on shoulder. Dense dry brush at night. Moonlit, lifted blacks, film grain. Start frame matches character bible. No subtitles.`,
    videoPrompt: `EXT. NIGHT. Photoreal cinematic MCU. Cast in this panel: CLAUDE. CLAUDE holds flashlight toward camera and shotgun on shoulder, speaks with tired stern authority toward off-screen bushes. Subtle stillness, one continuous shot, no cuts. Night brush, moonlit, lifted blacks, 24fps feature.`,
    negativePrompt: 'horror underlight, black denim shirt, wrong face, subtitles, captions',
    startFrame: '/Users/doughigson/Downloads/Claude.JPG',
    generateAudio: false,
    model: 'bytedance/seedance-2.5'
  },
  {
    title: '05 — RAPTOR bush emerge (echo VO in edit)',
    sortOrder: 2,
    durationSeconds: 5,
    shotType: 'medium',
    cameraMove: 'static',
    imagePrompt: `Cast in this panel: RAPTOR. Photoreal night. Dense dry thicket, moonlit bushes. Scout-scale biomechanical RAPTOR concealed in branches.`,
    videoPrompt: `EXT. NIGHT. Dense dry brush, moonlit, lifted blacks. Cast in this panel: RAPTOR. Ancient biomechanical scout RAPTOR slowly pushes through tangled bare bushes — branches part around head and shoulders. No humans. Locked camera, low angle, one shot, quiet dread. No subtitles.`,
    negativePrompt: 'humans, jump scare, subtitles',
    startFrame: `${WORK}/plates/_start_bush_hold.jpg`,
    referencePaths: ['/Users/doughigson/Downloads/scout_raptor_4_isolated_pngs/scout_raptor_front.png'],
    generateAudio: false,
    model: 'bytedance/seedance-2.5'
  },
  {
    title: '06 — MOOSE confused pause',
    sortOrder: 3,
    durationSeconds: 5,
    shotType: 'low medium',
    cameraMove: 'static',
    imagePrompt: `NIGHT. Bloodhound-type dog MOOSE on dirt, flashlight spill, Claude legs soft background. Photoreal, lifted blacks.`,
    videoPrompt: `NIGHT. Low angle. MOOSE the bloodhound freezes mid-walk, turns head back toward dark bushes, ears raised, confused uncertain. Flashlight on dirt. Claude walking away soft in background. One shot, photoreal, no subtitles. No dialogue.`,
    negativePrompt: 'subtitles, talking dog',
    startFrame: `${WORK}/frame_20s.jpg`,
    generateAudio: false,
    model: 'bytedance/seedance-2.5'
  }
]

async function main () {
  const { bearer } = await authBearer()

  const scenesResp = await api(bearer, `/api/projects/${PID}/scenes`)
  const scenes = scenesResp.scenes || []
  let scene = scenes.find(s => (s.heading || '').includes('37:30 buckshot'))
  if (!scene) {
    const created = await api(bearer, `/api/projects/${PID}/scenes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        heading: SCENE_HEADING,
        summary: 'Patch master 37:30–37:51 — Claude close regen, raptor mimic emerge, Moose confused pause. Audio: buckshot_claude_EXACT in edit.',
        body: 'Assembly: wide + bush + walkoff (local plates) sandwich these three gens.'
      })
    })
    scene = created.scene
    console.log('Created scene', scene.id, scene.heading)
  } else {
    console.log('Using scene', scene.id, scene.heading)
  }

  const results = []
  for (const spec of SHOTS) {
    const shotResp = await api(bearer, `/api/projects/${PID}/scenes/${scene.id}/shots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: spec.title,
        description: spec.title,
        shotType: spec.shotType,
        cameraMove: spec.cameraMove,
        durationSeconds: spec.durationSeconds,
        imagePrompt: spec.imagePrompt,
        videoPrompt: spec.videoPrompt,
        negativePrompt: spec.negativePrompt
      })
    })
    const shot = shotResp.shot
    const asset = await uploadAsset(bearer, spec.startFrame, {
      title: `${spec.title} — Start`,
      shotId: shot.id,
      sceneId: scene.id,
      panelIndex: spec.sortOrder
    })
    const framePath = `/api/projects/${PID}/assets/${asset.id}/media`
    const prefill = await api(
      bearer,
      `/api/projects/${PID}/video-panel-prefill?sceneId=${scene.id}&shotId=${shot.id}&applyProjectLook=1`
    )
    const prompt = prefill.prefill?.prompt || spec.videoPrompt

    const videoBody = {
      prompt,
      model: spec.model,
      aspectRatio: '16:9',
      resolution: '1080p',
      durationSeconds: spec.durationSeconds,
      frameImageUrl: framePath,
      negativePrompt: spec.negativePrompt,
      generateAudio: spec.generateAudio,
      projectId: PID,
      sceneId: scene.id,
      shotId: shot.id
    }

    const videoResp = await api(bearer, '/api/generate/video', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(videoBody)
    })

    const vgUrl = `${BASE}/tools/video-generation?projectId=${PID}&sceneId=${scene.id}&shotId=${shot.id}`
    const storyUrl = `${BASE}/projects/${PID}/storyboard?scene=${scene.id}`
    results.push({
      title: spec.title,
      shotId: shot.id,
      assetId: asset.id,
      videoGenerationUrl: vgUrl,
      storyboardUrl: storyUrl,
      job: videoResp.jobId || videoResp.id || videoResp
    })
    console.log('Queued', spec.title, 'shot', shot.id, 'job', videoResp.jobId || videoResp.status || 'ok')
  }

  const manifest = {
    projectId: PID,
    projectName: 'Alien Raptors',
    sceneId: scene.id,
    sceneHeading: scene.heading,
    shots: results,
    localAudio: `${WORK}/audio/buckshot_claude_EXACT_stereo_48k.wav`,
    note: 'Mute gen audio on 02; lay buckshot wav in NLE. Raptor echo uses same wav.'
  }
  const outPath = `${WORK}/aifs_buckshot_37-30_manifest.json`
  await import('fs').then(fs => fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2)))
  console.log('Wrote', outPath)
  console.log(JSON.stringify(manifest, null, 2))
}

main().catch(e => {
  console.error(e)
  process.exit(1)
})