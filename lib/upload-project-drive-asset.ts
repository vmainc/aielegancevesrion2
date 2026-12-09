export type DriveUploadProgress = {
  fileLoaded: number
  fileTotal: number
  fileName: string
  fileIndex: number
  fileCount: number
  phase: 'uploading' | 'processing'
  bytesDone: number
  bytesTotal: number
}

function parseUploadError (xhr: XMLHttpRequest): string {
  try {
    const j = JSON.parse(xhr.responseText) as { message?: string; statusMessage?: string }
    const msg = j.message || j.statusMessage
    if (msg) return msg
  } catch {
    /* ignore */
  }
  if (xhr.status === 413) {
    return 'File is too large. If cloud storage is enabled, try again; otherwise export a smaller file.'
  }
  if (xhr.status === 0) {
    return 'Upload blocked (often R2 CORS). See docs/R2-large-uploads.md on the server.'
  }
  return `Upload failed (${xhr.status || 'network error'}).`
}

function xhrPostMultipart (input: {
  url: string
  token: string
  formData: FormData
  fileIndex: number
  fileCount: number
  bytesBefore: number
  bytesTotal: number
  fileName: string
  fileSize: number
  onProgress?: (p: DriveUploadProgress) => void
}): Promise<void> {
  const base = {
    fileName: input.fileName,
    fileIndex: input.fileIndex,
    fileCount: input.fileCount,
    bytesTotal: input.bytesTotal
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', input.url)
    xhr.setRequestHeader('Authorization', `Bearer ${input.token}`)
    xhr.responseType = 'text'

    const push = (phase: DriveUploadProgress['phase'], fileLoaded: number, fileTotal: number) => {
      input.onProgress?.({
        ...base,
        phase,
        fileLoaded,
        fileTotal,
        bytesDone: input.bytesBefore + Math.min(fileLoaded, fileTotal || input.fileSize)
      })
    }

    xhr.upload.addEventListener('progress', (ev) => {
      const total = ev.lengthComputable ? ev.total : input.fileSize
      push('uploading', ev.loaded, total)
    })
    xhr.upload.addEventListener('load', () => {
      push('processing', input.fileSize, input.fileSize)
    })
    xhr.addEventListener('error', () => reject(new Error('Network error during upload.')))
    xhr.addEventListener('abort', () => reject(new Error('Upload cancelled.')))
    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve()
        return
      }
      reject(new Error(parseUploadError(xhr)))
    })

    push('uploading', 0, input.fileSize)
    xhr.send(input.formData)
  })
}

function xhrPutFile (input: {
  uploadUrl: string
  file: File
  contentType: string
  fileIndex: number
  fileCount: number
  bytesBefore: number
  bytesTotal: number
  onProgress?: (p: DriveUploadProgress) => void
}): Promise<void> {
  const base = {
    fileName: input.file.name,
    fileIndex: input.fileIndex,
    fileCount: input.fileCount,
    bytesTotal: input.bytesTotal
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', input.uploadUrl)
    xhr.setRequestHeader('Content-Type', input.contentType)

    const push = (phase: DriveUploadProgress['phase'], fileLoaded: number, fileTotal: number) => {
      input.onProgress?.({
        ...base,
        phase,
        fileLoaded,
        fileTotal,
        bytesDone: input.bytesBefore + Math.min(fileLoaded, fileTotal || input.file.size)
      })
    }

    xhr.upload.addEventListener('progress', (ev) => {
      const total = ev.lengthComputable ? ev.total : input.file.size
      push('uploading', ev.loaded, total)
    })
    xhr.upload.addEventListener('load', () => {
      push('processing', input.file.size, input.file.size)
    })
    xhr.addEventListener('error', () => {
      reject(
        new Error(
          'Direct upload to cloud storage failed. Check R2 CORS allows PUT from this site (see docs/R2-large-uploads.md).'
        )
      )
    })
    xhr.addEventListener('abort', () => reject(new Error('Upload cancelled.')))
    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve()
        return
      }
      reject(new Error(`Cloud storage rejected upload (${xhr.status}).`))
    })

    push('uploading', 0, input.file.size)
    xhr.send(input.file)
  })
}

async function uploadViaProxy (input: {
  projectId: string
  token: string
  file: File
  folderPath: string
  fileIndex: number
  fileCount: number
  bytesBefore: number
  bytesTotal: number
  onProgress?: (p: DriveUploadProgress) => void
}): Promise<void> {
  const title =
    input.file.name.replace(/\.[^.]+$/, '').slice(0, 200) || input.file.name.slice(0, 200)
  const fd = new FormData()
  fd.append('file', input.file, input.file.name)
  fd.append('kind', 'other')
  fd.append('title', title)
  fd.append('production_drive', '1')
  fd.append('folder_path', input.folderPath)

  const url = `/api/projects/${encodeURIComponent(input.projectId)}/assets/upload`
  await xhrPostMultipart({
    url,
    token: input.token,
    formData: fd,
    fileIndex: input.fileIndex,
    fileCount: input.fileCount,
    bytesBefore: input.bytesBefore,
    bytesTotal: input.bytesTotal,
    fileName: input.file.name,
    fileSize: input.file.size,
    onProgress: input.onProgress
  })
}

async function uploadViaDirectR2 (input: {
  projectId: string
  token: string
  file: File
  folderPath: string
  fileIndex: number
  fileCount: number
  bytesBefore: number
  bytesTotal: number
  onProgress?: (p: DriveUploadProgress) => void
}): Promise<void> {
  const title =
    input.file.name.replace(/\.[^.]+$/, '').slice(0, 200) || input.file.name.slice(0, 200)
  let init: { assetId: string; uploadUrl: string; contentType: string }
  try {
    init = await $fetch<{
      assetId: string
      uploadUrl: string
      contentType: string
    }>(`/api/projects/${encodeURIComponent(input.projectId)}/assets/upload-direct/init`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${input.token}` },
      body: {
        filename: input.file.name,
        sizeBytes: input.file.size,
        contentType: input.file.type || undefined,
        kind: 'other',
        title,
        production_drive: true,
        folder_path: input.folderPath
      }
    })
  } catch (e: unknown) {
    const msg =
      (e as { data?: { message?: string } })?.data?.message ||
      (e instanceof Error ? e.message : '')
    if (/R2|cloud storage|not configured/i.test(msg)) {
      throw new Error(
        `${input.file.name} is over ${Math.round(PROXY_MAX_BYTES / (1024 * 1024))}MB. ` +
          'The server needs Cloudflare R2 configured (see docs/R2-large-uploads.md).'
      )
    }
    throw e
  }

  await xhrPutFile({
    uploadUrl: init.uploadUrl,
    file: input.file,
    contentType: init.contentType || input.file.type || 'application/octet-stream',
    fileIndex: input.fileIndex,
    fileCount: input.fileCount,
    bytesBefore: input.bytesBefore,
    bytesTotal: input.bytesTotal,
    onProgress: input.onProgress
  })

  input.onProgress?.({
    fileName: input.file.name,
    fileIndex: input.fileIndex,
    fileCount: input.fileCount,
    phase: 'processing',
    fileLoaded: input.file.size,
    fileTotal: input.file.size,
    bytesDone: input.bytesBefore + input.file.size,
    bytesTotal: input.bytesTotal
  })

  await $fetch(`/api/projects/${encodeURIComponent(input.projectId)}/assets/upload-direct/complete`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${input.token}` },
    body: { assetId: init.assetId }
  })
}

/** Use direct R2 when configured; otherwise nginx-limited multipart (~100MB). */
const PROXY_MAX_BYTES = 100 * 1024 * 1024

export async function uploadProjectDriveAssetBatch (input: {
  projectId: string
  token: string
  files: File[]
  folderPath: string
  directUpload?: boolean
  onProgress?: (p: DriveUploadProgress) => void
}): Promise<{ ok: number; fail: number; lastError?: string }> {
  const files = input.files
  const bytesTotal = files.reduce((n, f) => n + f.size, 0)
  let bytesBefore = 0
  let ok = 0
  let fail = 0
  let lastError = ''
  const useDirect = Boolean(input.directUpload)

  for (let i = 0; i < files.length; i++) {
    const file = files[i]
    const fileIndex = i + 1
    try {
      // Large files must bypass nginx (~100MB). Use direct R2 whenever available; init fails clearly if not.
      if (useDirect || file.size > PROXY_MAX_BYTES) {
        await uploadViaDirectR2({
          projectId: input.projectId,
          token: input.token,
          file,
          folderPath: input.folderPath,
          fileIndex,
          fileCount: files.length,
          bytesBefore,
          bytesTotal,
          onProgress: input.onProgress
        })
      } else {
        await uploadViaProxy({
          projectId: input.projectId,
          token: input.token,
          file,
          folderPath: input.folderPath,
          fileIndex,
          fileCount: files.length,
          bytesBefore,
          bytesTotal,
          onProgress: input.onProgress
        })
      }
      ok++
    } catch (e: unknown) {
      fail++
      lastError = e instanceof Error ? e.message : 'Upload failed'
    }
    bytesBefore += file.size
  }

  return { ok, fail, lastError: lastError || undefined }
}