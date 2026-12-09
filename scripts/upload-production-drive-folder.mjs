#!/usr/bin/env node
/**
 * Bulk-upload a local folder to a project's Production Drive (multipart upload API).
 *
 *   AIFS_PROJECT_ID=... AIFS_API_BASE=https://aifilmstud.io AIFS_PB_TOKEN=... \
 *   SOURCE_DIR="$HOME/Desktop/war room/New Final" \
 *   FOLDER_PATH=war-room/scene-71/final \
 *   node scripts/upload-production-drive-folder.mjs
 *
 * Optional: SKIP_PATTERN='weapon A - jesus synced.mp4$' (regex) to skip duplicates
 */

import fs from 'node:fs'
import path from 'node:path'

const projectId = process.env.AIFS_PROJECT_ID?.trim()
const apiBase = (process.env.AIFS_API_BASE || 'https://aifilmstud.io').replace(/\/$/, '')
const token = process.env.AIFS_PB_TOKEN?.trim()
const sourceDir = process.env.SOURCE_DIR?.trim()
const folderPath = process.env.FOLDER_PATH?.trim() || ''
const skipPattern = process.env.SKIP_PATTERN ? new RegExp(process.env.SKIP_PATTERN, 'i') : /weapon A - jesus synced\.mp4$/i

const MEDIA = new Set(['.mp4', '.mov', '.webm', '.m4v', '.jpg', '.jpeg', '.png', '.webp', '.mp3', '.wav', '.pdf', '.txt'])

if (!projectId || !token || !sourceDir) {
  console.error('Set AIFS_PROJECT_ID, AIFS_PB_TOKEN, SOURCE_DIR')
  process.exit(1)
}

if (!fs.existsSync(sourceDir)) {
  console.error('SOURCE_DIR not found:', sourceDir)
  process.exit(1)
}

function walkFiles (dir, base = dir) {
  const out = []
  for (const name of fs.readdirSync(dir)) {
    if (name === '.DS_Store' || name === 'WAR_ROOM_UPLOAD_MANIFEST.md') continue
    const full = path.join(dir, name)
    const st = fs.statSync(full)
    if (st.isDirectory()) out.push(...walkFiles(full, base))
    else out.push({ full, rel: path.relative(base, full).replace(/\\/g, '/') })
  }
  return out
}

const files = walkFiles(sourceDir).filter((f) => {
  const ext = path.extname(f.full).toLowerCase()
  if (ext && MEDIA.has(ext)) return true
  if (!ext && fs.readFileSync(f.full, { start: 0, end: 12 }).includes(Buffer.from('ftyp'))) return true
  return false
})

console.log(`Uploading ${files.length} files to project ${projectId} → folder "${folderPath}"`)

let ok = 0
let fail = 0

for (const { full, rel } of files) {
  if (skipPattern.test(path.basename(full))) {
    console.log('  skip', rel)
    continue
  }
  const subFolder = path.dirname(rel)
  const driveFolder = [folderPath, subFolder === '.' ? '' : subFolder].filter(Boolean).join('/')
  const title = path.basename(full, path.extname(full)).slice(0, 200) || path.basename(full)
  const buf = fs.readFileSync(full)
  const fd = new FormData()
  fd.append('file', new Blob([buf]), path.basename(full))
  fd.append('kind', 'other')
  fd.append('title', title)
  fd.append('production_drive', '1')
  fd.append('folder_path', driveFolder)
  fd.append('notes', `Uploaded from ${rel}`)

  const url = `${apiBase}/api/projects/${encodeURIComponent(projectId)}/assets/upload`
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: fd
    })
    if (!res.ok) {
      const t = await res.text()
      console.error('  FAIL', rel, res.status, t.slice(0, 200))
      fail++
      continue
    }
    console.log('  ok  ', rel, '→', driveFolder)
    ok++
  } catch (e) {
    console.error('  FAIL', rel, e.message)
    fail++
  }
}

console.log(`Done: ${ok} ok, ${fail} failed`)
process.exit(fail ? 1 : 0)