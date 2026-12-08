import { getHeader } from 'h3'
import { isR2Configured } from '~/server/utils/r2-config'

/** Whether the server can write new project asset blobs to R2 (no secrets in response). */
export default defineEventHandler((event) => {
  if (!getHeader(event, 'authorization')?.trim()) {
    return { configured: false }
  }
  return { configured: isR2Configured() }
})