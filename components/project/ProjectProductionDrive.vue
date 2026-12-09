<template>
  <div class="space-y-5">
  <div
    class="rounded-xl border-2 border-dashed transition-colors p-6 sm:p-8 text-center"
    :class="[
      dragOver ? 'border-primary bg-primary/5' : 'border-gray-300 bg-gray-50/80',
      uploadBusy ? 'opacity-60 pointer-events-none' : ''
    ]"
    @dragenter.prevent="dragOver = true"
    @dragover.prevent="dragOver = true"
    @dragleave.prevent="dragOver = false"
    @drop.prevent="onDrop"
  >
    <p class="text-sm font-medium text-gray-900 mb-1">Drop footage, stills, or masters here</p>
    <p class="text-xs text-gray-500 mb-4">
      Team-shared project storage
      <span v-if="r2DirectUpload" class="text-primary">· large files upload direct to cloud (up to 5 GB each)</span>
      <span v-else-if="r2Ready" class="text-primary">· cloud backup enabled</span>
      <span v-else>· max ~100 MB per file until R2 is configured on the server</span>
    </p>
    <div class="flex flex-wrap justify-center gap-2">
      <label
        class="inline-flex cursor-pointer items-center px-4 py-2 rounded-lg bg-primary text-gray-950 text-sm font-semibold hover:bg-primary/90"
      >
        Upload files
        <input
          ref="fileInputRef"
          type="file"
          class="sr-only"
          multiple
          @change="onFileInput"
        >
      </label>
      <button
        type="button"
        class="inline-flex items-center px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-800 hover:bg-white"
        @click="promptNewFolder"
      >
        New folder
      </button>
    </div>
    <p v-if="uploadSummary && !uploadBusy" class="mt-3 text-xs text-gray-600">{{ uploadSummary }}</p>
  </div>

  <div
    v-if="uploadBusy && uploadProgress"
    class="rounded-xl border border-primary/35 bg-studio-slate p-5 shadow-sm space-y-4"
    role="status"
    aria-live="polite"
    aria-busy="true"
  >
    <FilmReelLoader
      size="sm"
      :label="uploadProgress.phase === 'processing' ? 'Saving to project' : 'Uploading to production drive'"
      :sub-label="`File ${uploadProgress.fileIndex} of ${uploadProgress.fileCount}`"
    />
    <p class="text-sm font-medium text-gray-900 truncate" :title="uploadProgress.fileName">
      {{ uploadProgress.fileName }}
    </p>
    <div class="space-y-2">
      <div class="flex flex-wrap justify-between gap-2 text-xs text-gray-600">
        <span>Overall progress</span>
        <span>
          {{ uploadPercent }}%
          · {{ formatByteCount(uploadProgress.bytesDone) }} / {{ formatByteCount(uploadProgress.bytesTotal) }}
        </span>
      </div>
      <div class="h-2.5 rounded-full bg-gray-200 overflow-hidden">
        <div
          class="h-full bg-primary transition-[width] duration-200 ease-out"
          :style="{ width: `${uploadPercent}%` }"
        />
      </div>
      <div class="flex flex-wrap justify-between gap-2 text-xs text-gray-500">
        <span v-if="uploadProgress.phase === 'processing'">Finishing save on server…</span>
        <span v-else>Sending file data…</span>
        <span class="font-medium text-gray-700">{{ uploadEtaLabel }}</span>
      </div>
    </div>
  </div>

  <nav v-if="folderSegments.length" class="flex flex-wrap items-center gap-1 text-sm text-gray-600">
    <button type="button" class="hover:text-primary font-medium" @click="currentFolder = ''">
      Production drive
    </button>
    <template v-for="(seg, i) in folderSegments" :key="i">
      <span class="text-gray-400" aria-hidden="true">/</span>
      <button
        type="button"
        class="hover:text-primary font-medium truncate max-w-[12rem]"
        @click="currentFolder = folderSegments.slice(0, i + 1).join('/')"
      >
        {{ seg }}
      </button>
    </template>
  </nav>

  <div
    v-if="loadError"
    class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
  >
    {{ loadError }}
  </div>

  <div v-if="loading" class="text-sm text-gray-500">Loading drive…</div>

  <template v-else>
    <div v-if="childFolders.length" class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      <button
        v-for="name in childFolders"
        :key="name"
        type="button"
        class="flex items-center gap-3 rounded-lg border border-gray-200 bg-studio-slate px-4 py-3 text-left hover:border-primary/40 hover:bg-gray-50 transition-colors"
        @click="openFolder(name)"
      >
        <span class="text-2xl leading-none" aria-hidden="true">📁</span>
        <span class="font-medium text-gray-900 truncate">{{ name }}</span>
      </button>
    </div>

    <div
      v-if="!childFolders.length && !folderItems.length"
      class="rounded-xl border border-gray-200 bg-studio-slate px-4 py-10 text-center text-sm text-gray-500"
    >
      No files in this folder yet. Upload or drop files above.
    </div>

    <div
      v-else-if="folderItems.length"
      class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      <article
        v-for="a in folderItems"
        :key="a.id"
        class="rounded-xl border border-gray-200 bg-studio-slate overflow-hidden flex flex-col shadow-sm"
      >
        <div class="aspect-video bg-gray-100 relative flex items-center justify-center overflow-hidden">
          <video
            v-if="mediaKind(a) === 'video' && playbackSrc(a)"
            :src="playbackSrc(a)"
            class="w-full h-full object-contain bg-black"
            controls
            preload="metadata"
          />
          <img
            v-else-if="mediaKind(a) === 'image' && playbackSrc(a)"
            :src="playbackSrc(a)"
            :alt="a.title"
            class="w-full h-full object-contain"
          >
          <div v-else class="text-center px-3">
            <span class="text-3xl" aria-hidden="true">{{ fileEmoji(a) }}</span>
            <p class="text-xs text-gray-500 mt-2 uppercase tracking-wide">{{ mediaKind(a) }}</p>
          </div>
        </div>
        <div class="p-3 flex-1 flex flex-col gap-2 min-w-0">
          <p class="text-sm font-semibold text-gray-900 truncate" :title="a.title">{{ a.title }}</p>
          <p class="text-xs text-gray-500">
            {{ sizeLabel(a) }}
            <span v-if="a.sceneId || a.shotId"> · linked</span>
          </p>
          <div class="flex flex-wrap gap-1.5 mt-auto pt-1">
            <a
              v-if="playbackSrc(a)"
              :href="playbackSrc(a)"
              download
              target="_blank"
              rel="noopener"
              class="text-xs font-medium px-2 py-1 rounded border border-gray-200 hover:bg-gray-50"
            >
              Download
            </a>
            <button
              type="button"
              class="text-xs font-medium px-2 py-1 rounded border border-gray-200 hover:bg-gray-50"
              @click="openLinkPanel(a)"
            >
              Link shot
            </button>
            <button
              type="button"
              class="text-xs font-medium px-2 py-1 rounded border border-gray-200 hover:bg-gray-50"
              :disabled="movingId === a.id"
              @click="promptMove(a)"
            >
              Move
            </button>
            <button
              type="button"
              class="text-xs font-medium px-2 py-1 rounded border border-red-200 text-red-700 hover:bg-red-50 ml-auto"
              :disabled="deletingId === a.id"
              @click="removeAsset(a)"
            >
              {{ deletingId === a.id ? 'Deleting…' : 'Delete' }}
            </button>
          </div>
        </div>
      </article>
    </div>
  </template>

  <div
    v-if="linkAsset"
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
    role="dialog"
    aria-modal="true"
    aria-labelledby="link-shot-title"
  >
    <div class="w-full max-w-md rounded-xl border border-gray-200 bg-studio-slate p-5 shadow-xl space-y-4">
      <h2 id="link-shot-title" class="text-base font-semibold text-gray-900">Link to scene / shot</h2>
      <p class="text-xs text-gray-500 truncate">{{ linkAsset.title }}</p>
      <label class="block text-xs font-medium text-gray-700">
        Scene
        <select
          v-model="linkSceneId"
          class="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          @change="linkShotId = ''"
        >
          <option value="">None</option>
          <option v-for="s in scenes" :key="s.id" :value="s.id">{{ s.heading || s.summary || s.id }}</option>
        </select>
      </label>
      <label v-if="linkSceneId" class="block text-xs font-medium text-gray-700">
        Shot
        <select v-model="linkShotId" class="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
          <option value="">Scene only</option>
          <option v-for="sh in linkShots" :key="sh.id" :value="sh.id">{{ shotLabel(sh) }}</option>
        </select>
      </label>
      <div class="flex justify-end gap-2 pt-2">
        <button
          type="button"
          class="px-3 py-2 text-sm rounded-lg border border-gray-300"
          @click="closeLinkPanel"
        >
          Cancel
        </button>
        <button
          type="button"
          class="px-3 py-2 text-sm rounded-lg bg-primary text-gray-950 font-semibold"
          :disabled="linkSaving"
          @click="saveLink"
        >
          {{ linkSaving ? 'Saving…' : 'Save' }}
        </button>
      </div>
    </div>
  </div>
  </div>
</template>

<script setup lang="ts">
import {
  assetsInDriveFolder,
  childFolderNames,
  driveAssetMediaKind,
  formatByteCount,
  formatDriveBytes,
  formatUploadEta,
  normalizeDriveFolderPath,
  stampProductionDriveMetadata
} from '~/lib/production-drive'
import { uploadProjectDriveAssetBatch, type DriveUploadProgress } from '~/lib/upload-project-drive-asset'
import { appendPlaybackAccessToken } from '~/lib/project-asset-playback-url'
import { formatApiFetchError } from '~/lib/format-api-fetch-error'
import type { CreativeSceneListItem } from '~/types/creative-scene'
import type { CreativeShot } from '~/types/creative-shot'
import type { ProjectAsset } from '~/types/project-asset'

const props = defineProps<{
  projectId: string
}>()

const { getAuthToken, initAuth, isAuthenticated } = useAuth()
const toast = useToast()

const fileInputRef = ref<HTMLInputElement | null>(null)
const loading = ref(false)
const loadError = ref('')
const allDriveItems = ref<ProjectAsset[]>([])
const currentFolder = ref('')
const dragOver = ref(false)
const uploadSummary = ref('')
const uploadProgress = ref<DriveUploadProgress | null>(null)
const uploadStartedAt = ref(0)
const deletingId = ref('')
const movingId = ref('')
const r2Ready = ref(false)
const r2DirectUpload = ref(false)

const scenes = ref<CreativeSceneListItem[]>([])
const shotsByScene = ref<Record<string, CreativeShot[]>>({})

const linkAsset = ref<ProjectAsset | null>(null)
const linkSceneId = ref('')
const linkShotId = ref('')
const linkSaving = ref(false)

const uploadBusy = computed(() => uploadProgress.value !== null)

const uploadPercent = computed(() => {
  const p = uploadProgress.value
  if (!p?.bytesTotal) return 0
  return Math.min(100, Math.round((p.bytesDone / p.bytesTotal) * 100))
})

const uploadEtaLabel = computed(() => {
  const p = uploadProgress.value
  if (!p || !uploadStartedAt.value) return formatUploadEta(null)
  const elapsed = (Date.now() - uploadStartedAt.value) / 1000
  if (elapsed < 2 || p.bytesDone < 64 * 1024) return formatUploadEta(null)
  const rate = p.bytesDone / elapsed
  if (rate <= 0) return formatUploadEta(null)
  const remaining = (p.bytesTotal - p.bytesDone) / rate
  if (p.phase === 'processing' && p.bytesDone >= p.bytesTotal * 0.99) {
    return 'Almost done…'
  }
  return formatUploadEta(remaining)
})

const authTokenState = ref(0)
watch(
  () => getAuthToken(),
  () => {
    authTokenState.value++
  }
)

const folderSegments = computed(() => {
  const p = normalizeDriveFolderPath(currentFolder.value)
  return p ? p.split('/') : []
})

const childFolders = computed(() => childFolderNames(allDriveItems.value, currentFolder.value))

const folderItems = computed(() =>
  assetsInDriveFolder(allDriveItems.value, currentFolder.value).sort((a, b) =>
    String(b.created || '').localeCompare(String(a.created || ''))
  )
)

const linkShots = computed(() => {
  const sid = linkSceneId.value
  if (!sid) return []
  return shotsByScene.value[sid] || []
})

function playbackSrc (a: ProjectAsset): string {
  void authTokenState.value
  const url = (a.fileUrl || '').trim()
  if (!url) return ''
  return appendPlaybackAccessToken(url, getAuthToken())
}

function mediaKind (a: ProjectAsset) {
  return driveAssetMediaKind(a.metadata, a.title)
}

function sizeLabel (a: ProjectAsset) {
  return formatDriveBytes(a.metadata) || '—'
}

function fileEmoji (a: ProjectAsset) {
  const k = mediaKind(a)
  if (k === 'audio') return '🎵'
  if (k === 'video') return '🎬'
  if (k === 'image') return '🖼'
  return '📄'
}

function shotLabel (sh: CreativeShot) {
  const t = (sh.title || sh.description || '').trim()
  return t || `Shot ${sh.sortOrder ?? ''}`
}

function openFolder (name: string) {
  const base = normalizeDriveFolderPath(currentFolder.value)
  currentFolder.value = base ? `${base}/${name}` : name
}

async function fetchDrive () {
  if (!props.projectId || !isAuthenticated.value) return
  loadError.value = ''
  loading.value = true
  try {
    await initAuth()
    const token = getAuthToken()
    if (!token) throw new Error('Sign in required')
    const res = await $fetch<{ items: ProjectAsset[] }>(`/api/projects/${props.projectId}/assets`, {
      query: { drive: '1' },
      headers: { Authorization: `Bearer ${token}` }
    })
    allDriveItems.value = res.items || []
    const cfg = await $fetch<{ configured?: boolean; directUpload?: boolean }>(
      '/api/storage/r2-status',
      { headers: { Authorization: `Bearer ${token}` } }
    ).catch(() => ({}))
    r2Ready.value = Boolean(cfg.configured)
    r2DirectUpload.value = Boolean(cfg.directUpload)
  } catch (e: unknown) {
    loadError.value = formatApiFetchError(e, 'Could not load production drive.')
  } finally {
    loading.value = false
  }
}

async function ensureScenes () {
  const token = getAuthToken()
  if (!token || !props.projectId) return
  if (scenes.value.length) return
  const res = await $fetch<{ scenes?: CreativeSceneListItem[] }>(
    `/api/projects/${props.projectId}/scenes`,
    { headers: { Authorization: `Bearer ${token}` } }
  ).catch(() => ({ scenes: [] }))
  scenes.value = res.scenes ?? []
}

async function ensureShotsForScene (sceneId: string) {
  const token = getAuthToken()
  if (!token || !props.projectId || !sceneId) return
  if (shotsByScene.value[sceneId]) return
  const res = await $fetch<{ shots?: CreativeShot[] }>(
    `/api/projects/${props.projectId}/scenes/${sceneId}/shots`,
    { headers: { Authorization: `Bearer ${token}` } }
  ).catch(() => ({ shots: [] }))
  shotsByScene.value = { ...shotsByScene.value, [sceneId]: res.shots ?? [] }
}

async function uploadFiles (files: FileList | File[]) {
  const list = Array.from(files)
  if (!list.length || !props.projectId || uploadBusy.value) return
  await initAuth()
  const token = getAuthToken()
  if (!token) {
    toast.showToast('Sign in to upload.', 'info')
    return
  }

  uploadSummary.value = ''
  uploadStartedAt.value = Date.now()
  const bytesTotal = list.reduce((n, f) => n + f.size, 0)
  uploadProgress.value = {
    fileLoaded: 0,
    fileTotal: list[0]?.size ?? 0,
    fileName: list[0]?.name ?? '',
    fileIndex: 1,
    fileCount: list.length,
    phase: 'uploading',
    bytesDone: 0,
    bytesTotal
  }

  try {
    const { ok, fail, lastError } = await uploadProjectDriveAssetBatch({
      projectId: props.projectId,
      token,
      files: list,
      folderPath: normalizeDriveFolderPath(currentFolder.value),
      directUpload: r2DirectUpload.value,
      onProgress: (p) => {
        uploadProgress.value = p
      }
    })
    uploadSummary.value =
      fail === 0
        ? `Uploaded ${ok} file${ok === 1 ? '' : 's'}.`
        : `Uploaded ${ok}; ${fail} failed (size limit or network).`
    if (fail === 0) toast.showToast('Upload complete.', 'success')
    else toast.showToast(lastError || uploadSummary.value, 'error')
    await fetchDrive()
  } finally {
    uploadProgress.value = null
    uploadStartedAt.value = 0
  }
}

function onFileInput (ev: Event) {
  const input = ev.target as HTMLInputElement
  if (input.files?.length) void uploadFiles(input.files)
  input.value = ''
}

function onDrop (ev: DragEvent) {
  dragOver.value = false
  if (ev.dataTransfer?.files?.length) void uploadFiles(ev.dataTransfer.files)
}

function promptNewFolder () {
  const name = window.prompt('Folder name (letters, numbers, spaces)')
  if (!name?.trim()) return
  const safe = name.trim().replace(/[/\\]+/g, '-')
  const base = normalizeDriveFolderPath(currentFolder.value)
  currentFolder.value = base ? `${base}/${safe}` : safe
}

async function removeAsset (a: ProjectAsset) {
  if (!props.projectId || deletingId.value) return
  if (!window.confirm(`Delete “${a.title}” from the production drive?`)) return
  deletingId.value = a.id
  try {
    const token = getAuthToken()
    await $fetch(`/api/projects/${props.projectId}/assets/${a.id}`, {
      method: 'DELETE',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined
    })
    allDriveItems.value = allDriveItems.value.filter((x) => x.id !== a.id)
    toast.showToast('File removed.', 'success')
  } catch (e: unknown) {
    toast.showToast(formatApiFetchError(e, 'Could not delete.'), 'error')
  } finally {
    deletingId.value = ''
  }
}

function promptMove (a: ProjectAsset) {
  const next = window.prompt('Move to folder path (empty = drive root)', driveFolderOf(a))
  if (next === null) return
  void moveAsset(a, normalizeDriveFolderPath(next))
}

function driveFolderOf (a: ProjectAsset) {
  const fp = a.metadata && typeof a.metadata.folder_path === 'string' ? a.metadata.folder_path : ''
  return normalizeDriveFolderPath(fp)
}

async function moveAsset (a: ProjectAsset, folderPath: string) {
  if (!props.projectId) return
  movingId.value = a.id
  try {
    const token = getAuthToken()
    await $fetch(`/api/projects/${props.projectId}/assets/${a.id}`, {
      method: 'PATCH',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: {
        metadata: stampProductionDriveMetadata(a.metadata, folderPath)
      }
    })
    await fetchDrive()
    toast.showToast('Moved.', 'success')
  } catch (e: unknown) {
    toast.showToast(formatApiFetchError(e, 'Could not move.'), 'error')
  } finally {
    movingId.value = ''
  }
}

async function openLinkPanel (a: ProjectAsset) {
  linkAsset.value = a
  linkSceneId.value = a.sceneId || ''
  linkShotId.value = a.shotId || ''
  await ensureScenes()
  if (linkSceneId.value) await ensureShotsForScene(linkSceneId.value)
}

function closeLinkPanel () {
  linkAsset.value = null
  linkSceneId.value = ''
  linkShotId.value = ''
}

watch(linkSceneId, (sid) => {
  if (sid) void ensureShotsForScene(sid)
})

async function saveLink () {
  const a = linkAsset.value
  if (!a || !props.projectId) return
  linkSaving.value = true
  try {
    const token = getAuthToken()
    await $fetch(`/api/projects/${props.projectId}/assets/${a.id}`, {
      method: 'PATCH',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: {
        sceneId: linkSceneId.value || null,
        shotId: linkShotId.value || null
      }
    })
    await fetchDrive()
    closeLinkPanel()
    toast.showToast('Link saved.', 'success')
  } catch (e: unknown) {
    toast.showToast(formatApiFetchError(e, 'Could not save link.'), 'error')
  } finally {
    linkSaving.value = false
  }
}

watch(
  () => [props.projectId, isAuthenticated.value] as const,
  () => {
    void fetchDrive()
  },
  { immediate: true }
)
</script>