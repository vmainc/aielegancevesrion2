/**
 * VMA social reel 01 — "ChatGPT is talking about your business"
 * Run: node scripts/aifs-vma-chatgpt-reel-01-setup.mjs
 */
import PocketBase from 'pocketbase'
import { mkdirSync, readFileSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const REPO = join(__dirname, '..')
const WORK = join(process.env.HOME, 'Movies', 'VMA', 'VMA_reels', 'chatgpt-local-business-01')
const BASE = 'https://aifilmstud.io'
const OWNER_ID = 'y0wrglcay85g9zi'
const PROJECT_NAME = 'VMA — ChatGPT Local Business'
const SCENE_HEADING = 'EXT. KC STOREFRONT — DAWN (ChatGPT reel 01)'
const ASPECT = '9:16'
const NEGATIVE =
  'subtitles, captions, on-screen text, readable words, letters, logos, watermarks, brand names, UI text, garbled typography'

const SHOTS = [
  {
    title: '01 — OPEN sign + chat bubble rises',
    sortOrder: 1,
    durationSeconds: 10,
    shotType: 'medium',
    cameraMove: 'slow dolly in',
    imagePrompt: `Photoreal vertical 9:16 social ad frame. Dawn at a Kansas City neighborhood storefront. A woman small-business owner in a casual apron turns the door sign from CLOSED to OPEN — shapes only, no readable letters. Warm golden sunrise through the glass. Her phone rests on the counter; a soft luminous chat bubble begins rising from the screen (no text inside the bubble). Inviting, cinematic, shallow depth of field. No on-screen text.`,
    videoPrompt: `DAWN. Photoreal cinematic vertical 9:16. Slow dolly in. The owner flips the storefront sign to OPEN; warm golden light spills into the shop. A glowing chat bubble drifts up from her phone on the counter. One continuous shot, gentle magical realism, 24fps feature look. No subtitles or on-screen text. No dialogue.`,
    referenceFromPrevious: false
  },
  {
    title: '02 — Bubble finds the glowing shop',
    sortOrder: 2,
    durationSeconds: 10,
    shotType: 'wide',
    cameraMove: 'tracking',
    imagePrompt: `Photoreal vertical 9:16. Same Kansas City street at dawn. One modest storefront radiates magenta and gold light; neighboring shops stay dim and muted. A luminous chat bubble floats above the glowing shop (empty bubble, no words). Urban Midwest architecture, wet pavement hints, hopeful tone. No readable signage or text.`,
    videoPrompt: `DAWN city street. Photoreal vertical 9:16. The chat bubble floats down the block and settles above her shop as it pulses magenta and gold while surrounding storefronts remain dim. Smooth lateral tracking shot, one continuous take, quiet wonder. No subtitles or on-screen text.`,
    referenceFromPrevious: true
  },
  {
    title: '03 — Checkmark smile + KC skyline',
    sortOrder: 3,
    durationSeconds: 10,
    shotType: 'wide',
    cameraMove: 'pull out',
    imagePrompt: `Photoreal vertical 9:16. Inside the warm shop, the owner smiles at her phone. A simple gold checkmark icon glows on the phone screen (generic UI shape, no words). Through the window, soft Kansas City skyline at sunrise. Composition that can pull out to a wide establishing view. No legible text anywhere.`,
    videoPrompt: `INTERIOR to EXTERIOR. Photoreal vertical 9:16. She notices her phone; a gold checkmark appears; she smiles with relief. Camera pulls back through the window to a wide sunrise view of the Kansas City skyline. One continuous shot, warm hopeful grade. No subtitles or on-screen text.`,
    referenceFromPrevious: true
  }
]

function loadEnv () {
  const envPath = join(REPO, '.env')
  const env = {}
  for (const line of readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^([^#=]+)=(.*)$/)
    if (m) env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, '')
  }
  return env
}

async function authContext () {
  const env = loadEnv()
  const pb = new PocketBase(`${BASE}/pb`)
  await pb.collection('_superusers').authWithPassword(env.POCKETBASE_ADMIN_EMAIL, env.POCKETBASE_ADMIN_PASSWORD)
  const client = await pb.collection('users').impersonate(OWNER_ID, 3600)
  return {
    bearer: `Bearer ${client.authStore.token}`,
    pb
  }
}

async function publicAssetFileUrl (pb, assetId) {
  const asset = await pb.collection('project_assets').getOne(assetId)
  return pb.files.getURL(asset, asset.file)
}

async function api (bearer, path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: { Authorization: bearer, ...(opts.headers || {}) }
  })
  const text = await res.text()
  let json
  try {
    json = JSON.parse(text)
  } catch {
    json = { raw: text.slice(0, 400) }
  }
  if (!res.ok) throw new Error(`${opts.method || 'GET'} ${path} ${res.status}: ${json.message || text.slice(0, 200)}`)
  return json
}

async function ensureProject (bearer) {
  const my = await api(bearer, '/api/projects/my')
  let project = (my.items || []).find(p => p.name === PROJECT_NAME)
  if (project) {
    console.log('Using project', project.id, project.name)
    return project.id
  }
  const created = await api(bearer, '/api/projects/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: PROJECT_NAME,
      aspectRatio: ASPECT,
      goal: 'social',
      workflowMode: 'generate'
    })
  })
  project = created.project
  console.log('Created project', project.id, project.name)

  await api(bearer, `/api/projects/${project.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      targetDurationSeconds: 30,
      synopsis:
        'Three-shot VMA reel: a Kansas City shop owner opens at dawn, a chat bubble finds her glowing storefront, she gets a gold checkmark and the skyline opens up. Captions and VMA stinger added in CapCut.',
      genre: 'Commercial',
      tone: 'Warm, hopeful, magical-realism social ad',
      director: {
        name: 'KC dawn social',
        style: 'Photoreal cinematic vertical; clean composition; no on-screen typography',
        tone: 'Optimistic small-business empowerment',
        camera_preferences: 'Slow dolly, gentle tracking, final pull-out to skyline',
        lighting_style: 'Golden hour dawn, magenta-gold accent on hero shop only',
        pacing: 'Deliberate 10s beats; one idea per shot'
      }
    })
  })
  return project.id
}

async function ensureScene (bearer, projectId) {
  const scenesResp = await api(bearer, `/api/projects/${projectId}/scenes`)
  const scenes = scenesResp.scenes || []
  let scene = scenes.find(s => (s.heading || '').includes('ChatGPT reel 01'))
  if (scene) {
    console.log('Using scene', scene.id, scene.heading)
    return scene
  }
  const created = await api(bearer, `/api/projects/${projectId}/scenes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      heading: SCENE_HEADING,
      summary: 'ChatGPT local business reel — 3×10s + VMA stinger in edit',
      body: 'Hook caption for edit: "Did you know ChatGPT already recommends local businesses?" No AI-generated on-screen text.'
    })
  })
  scene = created.scene
  console.log('Created scene', scene.id, scene.heading)
  return scene
}

async function generateStartFrame (bearer, projectId, sceneId, shot, panelIndex, referenceMediaPath) {
  const body = {
    prompt: shot.imagePrompt,
    projectId,
    sceneId,
    shotId: shot.id,
    frameRole: 'start',
    aspectRatio: ASPECT,
    category: 'storyboards',
    n: 1,
    filmControls: {
      shotSize: shot.shotType,
      lighting: 'golden hour dawn',
      style: 'photoreal cinematic'
    },
    advanced: { negativePrompt: NEGATIVE }
  }
  if (referenceMediaPath) {
    body.referenceImageUrls = [referenceMediaPath]
  }
  const img = await api(bearer, '/api/generate/images', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
  const assetId = img.attachedStoryboardAssetId
  if (!assetId) {
    throw new Error(`Start frame for ${shot.title} did not attach to storyboard`)
  }
  return {
    assetId,
    mediaPath: `/api/projects/${projectId}/assets/${assetId}/media`
  }
}

async function pollVideoAndIngest (bearer, projectId, sceneId, shotTitle, shotId, jobId) {
  for (let i = 0; i < 120; i++) {
    await new Promise(r => setTimeout(r, 10_000))
    const st = await api(bearer, `/api/generate/video/status?jobId=${jobId}`)
    if (st.status === 'completed' && st.videoUrl) {
      const ing = await api(bearer, `/api/projects/${projectId}/assets/ingest-from-url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: st.videoUrl,
          kind: 'video',
          title: `${shotTitle} — Video`,
          notes: 'VMA ChatGPT reel 01 — Seedance 2.5 9:16 10s',
          metadata: { scene_id: sceneId, shot_id: shotId, source: 'video_generation' }
        })
      })
      return { videoUrl: st.videoUrl, videoAssetId: ing.asset?.id }
    }
    if (st.status === 'failed' || st.status === 'cancelled' || st.status === 'expired') {
      throw new Error(`Video failed for ${shotTitle}: ${st.message || st.status}`)
    }
  }
  throw new Error(`Timed out waiting for video: ${shotTitle}`)
}

async function main () {
  mkdirSync(WORK, { recursive: true })
  const { bearer, pb } = await authContext()
  const projectId = await ensureProject(bearer)
  const scene = await ensureScene(bearer, projectId)

  const results = []
  let prevMediaPath = null

  for (const spec of SHOTS) {
    const shotResp = await api(bearer, `/api/projects/${projectId}/scenes/${scene.id}/shots`, {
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
        negativePrompt: NEGATIVE
      })
    })
    const shot = shotResp.shot

    const refPath = spec.referenceFromPrevious && prevMediaPath ? prevMediaPath : null
    console.log('Generating start frame for', spec.title, refPath ? '(with continuity ref)' : '')
    const frame = await generateStartFrame(bearer, projectId, scene.id, shot, spec.sortOrder, refPath)
    prevMediaPath = frame.mediaPath

    const prefill = await api(
      bearer,
      `/api/projects/${projectId}/video-panel-prefill?sceneId=${scene.id}&shotId=${shot.id}&applyProjectLook=1`
    )
    const prompt = prefill.prefill?.prompt || spec.videoPrompt
    const framePublicUrl = await publicAssetFileUrl(pb, frame.assetId)

    const videoResp = await api(bearer, '/api/generate/video', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        model: 'bytedance/seedance-2.5',
        aspectRatio: ASPECT,
        resolution: '1080p',
        durationSeconds: spec.durationSeconds,
        frameImageUrl: framePublicUrl,
        negativePrompt: NEGATIVE,
        generateAudio: false,
        projectId,
        sceneId: scene.id,
        shotId: shot.id
      })
    })

  const ingested = await pollVideoAndIngest(
      bearer,
      projectId,
      scene.id,
      spec.title,
      shot.id,
      videoResp.jobId || videoResp.id
    )

    const row = {
      title: spec.title,
      shotId: shot.id,
      startAssetId: frame.assetId,
      videoJobId: videoResp.jobId || videoResp.id,
      videoAssetId: ingested.videoAssetId,
      videoUrl: ingested.videoUrl,
      storyboardUrl: `${BASE}/projects/${projectId}/storyboard?scene=${scene.id}`,
      videoGenerationUrl: `${BASE}/tools/video-generation?projectId=${projectId}&sceneId=${scene.id}&shotId=${shot.id}`
    }
    results.push(row)
    console.log('Queued video', spec.title, 'job', row.videoJobId)
  }

  const manifest = {
    projectId,
    projectName: PROJECT_NAME,
    sceneId: scene.id,
    sceneHeading: scene.heading,
    aspectRatio: ASPECT,
    editNotes: {
      hookCaption: 'Did you know ChatGPT already recommends local businesses?',
      vmaStinger: 'Add 2–3s VMA stinger in CapCut after ~30s of shots',
      noAiText: 'All prompts avoid on-screen text; add captions in CapCut or Instagram'
    },
    shots: results,
    projectUrl: `${BASE}/projects/${projectId}/storyboard?scene=${scene.id}`
  }
  const outPath = join(WORK, 'aifs_vma_chatgpt_reel_01_manifest.json')
  writeFileSync(outPath, JSON.stringify(manifest, null, 2))
  console.log('Wrote', outPath)
  console.log(JSON.stringify(manifest, null, 2))
}

main().catch(e => {
  console.error(e)
  process.exit(1)
})